// @ts-check
// Bespoke Cozy (Market) and War (Horror) 3D models for the second wave of exotic running gear:
//   skillet - Sizzling Skillet / DRIFT-SKIFF Sled (cast-iron fajita skillet airboat / hydroplane drift-sled with stern fan & rudders)
//   orbit   - Conveyor Hotpot / ORBITAL Pontoon (tabletop hotpot / mag-lev pylon encircled by 3 orbiting shabu-bowls / shield-mine pods)
//   waffle  - Waffle Iron / JAW-TRAP Chassis (4-legged low crawler carrying a giant hinged Belgian waffle maker / hydraulic bear-trap jaw)
// Kept in its own focused module (<30 KB) and re-exported through EXOTIC_LEGS in src/mech/legs-exotic.js.
import * as THREE from 'three';
import { nb, hz, bolts, put, walkerLeg, piston, pr } from './animal.js';

const H = Math.PI / 2, TAU = Math.PI * 2;
const m = (cozy, warKey = 'P') => (hz() ? warKey : cozy);
const node = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

function hip(b, y) {
  b.cyl('K', 0.44, 0.52, 0.22, 12, 0, y - 0.08, 0);
  b.torus('L', 0.46, 0.045, 0, y + 0.04, 0, H, 0, 0, 12);
  b.cyl('SD', 0.36, 0.44, 0.2, 12, 0, y + 0.09, 0);
}

// ---------------------------------------------------------------------------------------------
// 1. Sizzling Skillet / DRIFT-SKIFF Sled: wide, hunkered cast-iron fajita skillet airboat / hydroplane assault sled (hipY = 1.74).
export function skilletLegs(l, pal, mat) {
  const group = new THREE.Group();
  const hipY = 1.74, R = 1.52;
  const iron = m(0x28262c, 'P'), ironL = m(0x46424c, 'PL'), brass = m(0xe0a238, 'L'), red = m(0xd8442f, 'S'), butter = m(0xffe066, 'PD');

  /* Squat, flared gimbal saddle (`body`) hunkered deep inside the wide skillet pan so there is zero cylindrical neck! */
  const ub = nb(pal);
  if (hz()) {
    ub.lathe('PD', [[0, 0], [1.06, 0.04], [0.98, 0.34], [0.8, 0.68], [0.6, hipY - 0.68], [0, hipY - 0.64]], 20, 0, 0.64, 0);
    ub.torus('K', 0.94, 0.062, 0, 0.94, 0, H, 0, 0, 20);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.52;
      ub.cbox('SD', 0.18, 0.44, 0.24, Math.sin(a) * 0.84, 1.08, Math.cos(a) * 0.84, 0.035, 0, a, sTilt(i));
      if (i % 2 === 0) ub.gbox('G', 2.0, 0.1, 0.18, 0.05, Math.sin(a) * 0.94, 1.06, Math.cos(a) * 0.94, 0, a, 0);
    }
  } else {
    /* Wide hammered-copper fajita cloche & heaped sizzling mound filling the pan beneath the seated core! */
    ub.lathe(0xc85e2a, [[0, 0], [1.08, 0.04], [0.98, 0.36], [0.82, 0.7], [0.62, hipY - 0.68], [0, hipY - 0.64]], 20, 0, 0.64, 0);
    ub.torus(brass, 0.98, 0.058, 0, 0.88, 0, H, 0, 0, 20);
    ub.torus(0xfff4dc, 0.76, 0.046, 0, 1.24, 0, H, 0, 0, 18);
  }
  hip(ub, hipY);
  const body = put(group, ub.build(mat));

  /* Wide lower drift-skiff hull (`sled`, y = 0.03..1.05) + oversized stern shrouded prop-fan (`fan`) + twin rudders (`rudders`). */
  const sled = node(group, 0, 0, 0), sb = nb(pal);
  sb.ao = 0.14;
  if (hz()) {
    /* Wide, low-slung armoured swamp-airboat / hydroplane sled with sloped chine prow & wide outrigger drift pontoons! */
    sb.tbox('P', 2.04, 0.4, 2.54, 0.84, 0.86, 0, 0.38, -0.04);
    sb.tbox('PL', 1.72, 0.26, 0.92, 0.56, 0.72, 0, 0.35, 1.54, 0.12);
    sb.rbox('PD', 1.84, 0.18, 2.02, 0, 0.66, -0.06, 0.055);
    sb.gbox('G', 2.2, 0.78, 0.07, 0.06, 0, 0.44, 1.98);
    sb.sym((s) => {
      sb.rbox('SD', 0.38, 0.26, 2.24, s * 1.32, 0.16, -0.02, 0.065);
      sb.tbox('K', 0.34, 0.2, 0.58, 0.5, 0.65, s * 1.32, 0.17, 1.28, -0.14);
      sb.cbox('PD', 0.42, 0.13, 0.32, s * 1.1, 0.36, 0.56, 0.035, 0, 0, s * -0.24);
      sb.cbox('PD', 0.42, 0.13, 0.32, s * 1.1, 0.36, -0.62, 0.035, 0, 0, s * -0.24);
      sb.gbox('G', 2.0, 0.05, 0.06, 1.56, s * 1.51, 0.17, -0.02);
    });
    /* Oversized shrouded stern prop-fan duct ring & twin braced struts at z = -1.42, y = 0.84. */
    sb.torus('PD', 0.64, 0.085, 0, 0.84, -1.42, 0, 0, 0, 22);
    sb.torus('L', 0.66, 0.032, 0, 0.84, -1.34, 0, 0, 0, 22);
    sb.sym((s) => sb.cbox('K', 0.12, 0.54, 0.2, s * 0.54, 0.58, -1.34, 0.03, 0.22, 0, s * 0.18));
  } else {
    /* Exaggerated wide black cast-iron fajita skillet pan (`R = 1.52`) + twin melting golden butter-pat outrigger skids! */
    sb.lathe(iron, [[0, 0], [R * 0.85, 0.02], [R, 0.38], [R * 0.96, 0.54], [R * 0.86, 0.54], [R * 0.78, 0.2], [0, 0.2]], 30, 0, 0.14, 0);
    sb.torus(ironL, R * 0.97, 0.058, 0, 0.66, 0, H, 0, 0, 30);
    /* Dual cast-iron triangular pour spouts on the flanks (±1.58, y = 0.62) + rich sizzling glaze bed! */
    sb.sym((s) => sb.cone(iron, 0.26, 0.32, 4, s * (R + 0.06), 0.62, 0, 0, 0, s * -H * 0.82));
    sb.cyl(0xd8681e, R * 0.84, R * 0.84, 0.07, 26, 0, 0.38, 0);
    /* Sizzling charred red/green bell-pepper strips, caramelized onion rings, and melting butter pats around the wide pan! */
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + 0.2, rx = Math.sin(a) * 1.18, rz = Math.cos(a) * 1.18;
      if (i % 3 === 0) sb.torus(0xf6e6f0, 0.15, 0.032, rx, 0.44, rz, H, 0.12, a, 10);
      else sb.rbox(i % 2 ? 0xd83b28 : 0x5da83c, 0.11, 0.06, 0.38, rx, 0.44, rz, 0.025, 0, a + 0.6, 0);
    }
    /* Twin golden melting butter-pat outrigger skids kissing the floor at y = 0.03! */
    sb.sym((s) => {
      sb.rbox(butter, 0.42, 0.18, 1.72, s * 1.28, 0.12, 0.04, 0.055);
      sb.rbox(0xfff3a8, 0.32, 0.07, 1.4, s * 1.28, 0.22, 0.04, 0.03);
      sb.cyl(ironL, 0.06, 0.06, 0.36, 8, s * 1.18, 0.3, 0.48, 0, 0, s * 0.38);
      sb.cyl(ironL, 0.06, 0.06, 0.36, 8, s * 1.18, 0.3, -0.44, 0, 0, s * 0.38);
    });
    /* Chunky forward-projecting cast-iron skillet handle + red silicone chef's grip sleeve & brass hanging ring (low at y = 0.58)! */
    sb.rbox(iron, 0.38, 0.13, 0.62, 0, 0.56, R + 0.2, 0.045, -0.08);
    sb.rbox(red, 0.44, 0.16, 0.74, 0, 0.61, R + 0.64, 0.06, -0.08);
    sb.torus(brass, 0.13, 0.032, 0, 0.64, R + 1.05, H, 0, 0, 10);
    /* Oversized brass-caged swamp-airboat fan shroud on the stern (z = -1.42, y = 0.84)! */
    sb.torus(brass, 0.64, 0.06, 0, 0.84, -1.42, 0, 0, 0, 22);
    sb.torus(brass, 0.44, 0.028, 0, 0.84, -1.48, 0, 0, 0, 18);
    for (let i = 0; i < 4; i++) sb.box(brass, 0.032, 1.24, 0.032, 0, 0.84, -1.48, 0, 0, (i * H) / 2);
    sb.sym((s) => sb.cbox(iron, 0.12, 0.52, 0.18, s * 0.52, 0.58, -1.32, 0.03, 0.2, 0, s * 0.18));
  }
  put(sled, sb.build(mat));

  /* Stern prop-fan (`fan`, spins around Z) + twin hinged airboat rudders (`rudders`, deflect around Y). */
  const fan = node(sled, 0, 0.84, -1.41), fb = nb(pal);
  fb.ao = 0.08;
  fb.tube('K', 0.15, 0.18, 10, 0, 0, 0);
  fb.cone(brass, 0.14, 0.16, 10, 0, 0, -0.11, -H);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    fb.cbox(hz() ? 'L' : brass, 0.17, 0.54, 0.036, Math.cos(a - H) * 0.29, Math.sin(a - H) * 0.29, 0, 0.012, 0, 0.38, a);
  }
  put(fan, fb.build(mat));

  const rudders = [1, -1].map((s) => {
    const rn = node(sled, s * 0.38, 0.84, -1.6), rb = nb(pal);
    rb.ao = 0.1;
    rb.cyl('K', 0.036, 0.036, 0.9, 6, 0, 0, 0);
    rb.rbox(hz() ? 'P' : red, 0.06, 0.82, 0.38, 0, 0, -0.2, 0.022);
    rb.rbox(brass, 0.07, 0.74, 0.07, 0, 0, -0.37, 0.016);
    put(rn, rb.build(mat));
    return rn;
  });

  return { group, hipY, kind: 'skillet', mount: 'deck', seatCap: 0.22, body, skillet: { sled, fan, rudders } };
}
const sTilt = (i) => (i % 2 ? 0.16 : -0.16);

// ---------------------------------------------------------------------------------------------
// 2. Conveyor Hotpot / ORBITAL Pontoon: wide squat hotpot cauldron / mag-lev hub encircled by 3 chunky orbiting pots/pods (hipY = 1.74).
function buildOrbitPod(pal, mat, idx) {
  const b = nb(pal);
  b.ao = 0.12;
  const copper = m(0xd87432, 'P'), brass = m(0xf2be42, 'L'), red = m(0xb82e22, 'SD'), cream = m(0xfff6e8, 'PL');
  if (hz()) {
    /* Chunky armoured rotary shield-mine pontoon: curved front deflector shield + glowing core cell + lower stabilizer fin. */
    b.rbox('P', 0.72, 0.4, 0.56, 0, 0, 0, 0.08);
    b.cbox('L', 0.82, 0.44, 0.14, 0, 0.02, 0.29, 0.035, -0.12);
    b.sym((s) => b.cbox('PD', 0.2, 0.38, 0.42, s * 0.36, 0, 0.09, 0.03, 0, s * 0.35, 0));
    b.gbox('G', 2.4, 0.44, 0.12, 0.09, 0, 0.04, 0.35);
    b.gcyl('G', 2.2, 0.18, 0.18, 0.09, 10, 0, 0.24, -0.02);
    b.cone('K', 0.18, 0.2, 6, 0, -0.25, 0, Math.PI);
  } else {
    /* Oversized simmering copper & crimson shabu-shabu / conveyor-sushi pot (`r = 0.47`) with broth, tofu, narutomaki, & handles! */
    const potCol = idx === 1 ? red : copper;
    b.lathe(potCol, [[0, 0], [0.32, 0.02], [0.45, 0.26], [0.47, 0.36], [0.41, 0.36], [0.37, 0.14], [0, 0.14]], 18, 0, -0.18, 0);
    b.torus(brass, 0.46, 0.04, 0, 0.17, 0, H, 0, 0, 18);
    b.sym((s) => b.torus(brass, 0.11, 0.028, s * 0.49, 0.1, 0, 0, H, 0, 8));
    /* Rich golden/spicy broth + floating tofu cube, narutomaki swirl, and scallion garnish! */
    b.cyl(idx === 0 ? 0xe8522a : 0xf2a830, 0.41, 0.41, 0.06, 16, 0, 0.13, 0);
    b.rbox(cream, 0.17, 0.11, 0.17, -0.11, 0.18, 0.06, 0.025, 0, 0.4, 0);
    b.cyl(cream, 0.13, 0.13, 0.055, 10, 0.12, 0.18, -0.05);
    b.torus(0xff6a88, 0.065, 0.018, 0.12, 0.21, -0.05, H, 0, 0, 8);
    b.ball(0x5da83c, 0.085, 0, -0.03, 0.19, -0.14, 1.1, 0.7, 1.1);
  }
  return b.build(mat);
}

export function hotpotLegs(l, pal, mat) {
  const group = new THREE.Group();
  const hipY = 1.74, rBase = 1.56, py = 0.54;
  const b = nb(pal);
  const enamel = m(0xa8281e, 'S'), brass = m(0xf2be42, 'L'), dark = m(0x322220, 'K'), cream = m(0xfff6e8, 'PL');

  /* Wide, planted tabletop stove / mag-lev base (`r = 1.16`) + squat flared cauldron/hub so there is zero skinny barrel! */
  b.cyl(dark, 1.06, 1.18, 0.2, 22, 0, 0.12, 0);
  b.torus(brass, 1.13, 0.058, 0, 0.2, 0, H, 0, 0, 22);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.78;
    b.rbox(brass, 0.28, 0.14, 0.42, Math.sin(a) * 1.04, 0.09, Math.cos(a) * 1.04, 0.04, 0, a, 0);
  }
  if (hz()) {
    /* Squat, wide-shouldered armoured mag-lev reactor hub (`r = 1.14`) with 6 radial buttress fins & glowing induction coil! */
    b.lathe('P', [[0, 0], [1.06, 0.04], [1.14, 0.46], [1.04, 0.88], [0.76, 1.2], [0.58, hipY - 0.24], [0, hipY - 0.2]], 20, 0, 0.2, 0);
    b.torus('PD', 1.1, 0.08, 0, py + 0.08, 0, H, 0, 0, 22);
    b.gcyl('G', 2.4, 1.12, 1.12, 0.06, 22, 0, py + 0.08, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      b.cbox('SD', 0.18, 0.68, 0.34, Math.sin(a) * 0.94, 0.82, Math.cos(a) * 0.94, 0.035, 0, a, 0);
    }
  } else {
    /* Wide, squat crimson-enamel & brass Chinese hotpot cauldron (`r = 1.18`) with big brass lion-rings & bubbling broth collar! */
    b.lathe(enamel, [[0, 0], [0.98, 0.04], [1.18, 0.52], [1.12, 0.94], [0.84, 1.18], [0.6, hipY - 0.24], [0, hipY - 0.2]], 22, 0, 0.2, 0);
    b.torus(brass, 1.16, 0.065, 0, 0.86, 0, H, 0, 0, 22);
    b.torus(brass, 0.94, 0.052, 0, 1.22, 0, H, 0, 0, 20);
    b.torus(cream, 0.72, 0.044, 0, 1.42, 0, H, 0, 0, 18);
    b.sym((s) => b.torus(brass, 0.18, 0.042, s * 1.18, 0.72, 0, 0, H, 0, 12));
    /* Glowing stove burner windows around the wide lower hearth! */
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      b.gbox(0xff7a2a, 1.9, 0.2, 0.11, 0.06, Math.sin(a) * 1.02, 0.38, Math.cos(a) * 1.02, 0, a, 0);
    }
  }
  hip(b, hipY);
  const body = put(group, b.build(mat));

  /* Orbiting conveyor-belt / mag-lev ring (`ring` at shin height py = 0.54, well below arms!) holding 3 chunky pod nodes! */
  const ring = node(group, 0, py, 0);
  const rb = nb(pal);
  rb.ao = 0.08;
  rb.torus(hz() ? 'K' : brass, rBase * 0.94, 0.048, 0, -0.08, 0, H, 0, 0, 30);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    rb.rbox(hz() ? 'SD' : brass, 0.12, 0.07, rBase * 0.42, Math.sin(a) * (rBase * 0.72), -0.08, Math.cos(a) * (rBase * 0.72), 0.02, 0, a, 0);
  }
  put(ring, rb.build(mat));

  const pods = [0, 1, 2].map((i) => {
    const a = (i / 3) * TAU;
    const pn = node(ring, Math.sin(a) * rBase, 0, Math.cos(a) * rBase);
    pn.rotation.y = a;
    put(pn, buildOrbitPod(pal, mat, i));
    return pn;
  });

  return { group, hipY, kind: 'orbit', mount: 'deck', seatCap: 0.22, body, orbit: { ring, pods, r: rBase } };
}

// ---------------------------------------------------------------------------------------------
// 3. Waffle Iron / JAW-TRAP Chassis: 4 scrappy low-set crawler legs carrying a giant forward-hinged Belgian waffle iron
//    or hydraulic bear-trap jaw at shin height (`y = 0.58, z = 0.74..2.02`), clear of all arms & weapons (`hipY = 1.90`).
export function waffleLegs(l, pal, mat) {
  const group = new THREE.Group();
  const hipY = 1.9, hy = 1.18, L1 = 0.62, L2 = 0.68;
  const iron = m(0x2e2b32, 'P'), ironL = m(0x4c4752, 'PL'), brass = m(0xe8a638, 'L'), waffle = m(0xeba844, 'PD'), red = m(0xd8442f, 'S'), butter = m(0xffe270, 'G');

  /* Wide, muscular 4-legged brawler pelvis & furnace housing meeting the seated core with zero skinny neck. */
  const b = nb(pal);
  b.rbox(hz() ? 'P' : iron, 1.38, 0.52, 1.46, 0, 1.12, -0.06, 0.12);
  b.rbox(brass, 1.48, 0.13, 1.56, 0, 0.86, -0.06, 0.045);
  if (hz()) {
    b.tbox('P', 1.22, 0.56, 1.24, 0.82, 0.82, 0, 1.56, -0.04);
    b.sym((s) => {
      b.cbox('PD', 0.22, 0.36, 0.68, s * 0.62, 0.72, 0.56, 0.04, 0.22);
      b.cyl('L', 0.055, 0.055, 0.56, 8, s * 0.7, 0.78, 0.54, 1.15);
      b.gbox('R', 1.9, 0.12, 0.06, 0.05, s * 0.46, 1.12, -0.8);
    });
  } else {
    b.lathe(red, [[0, 0], [0.78, 0.04], [0.72, 0.32], [0.58, hipY - 1.22], [0, hipY - 1.18]], 16, 0, 1.22, -0.04, 0, 0, 0, 0.96, 1.04);
    b.torus(brass, 0.68, 0.05, 0, 1.48, -0.04, H, 0, 0, 16);
    /* Rear brass thermostat dial + twin syrup-jug counterweights tucked cleanly below back-pack clearance. */
    b.cyl(brass, 0.22, 0.22, 0.1, 12, 0, 1.16, -0.82, H);
    b.box(red, 0.04, 0.16, 0.04, 0, 1.2, -0.88, 0, 0, 0.45);
    b.sym((s) => b.cyl(ironL, 0.14, 0.16, 0.52, 10, s * 0.58, 0.68, 0.58, 1.25));
  }
  /* Heavy front hinge yoke at (0, 0.58, 0.74) supporting the oversized waffle-iron / bear-trap jaws! */
  b.rbox('SD', 1.28, 0.28, 0.38, 0, 0.62, 0.68, 0.05);
  b.axle('K', 0.14, 1.46, 12, 0, 0.58, 0.76);
  b.axle(brass, 0.08, 1.56, 10, 0, 0.58, 0.76);
  hip(b, hipY);
  const body = put(group, b.build(mat));

  /* Oversized hinged horizontal jaw assembly (`upper` & `lower` pivoted at y = 0.58, z = 0.76 on `body`, max y < 0.95)! */
  const upper = node(body, 0, 0.63, 0.76), lower = node(body, 0, 0.53, 0.76);
  const ub = nb(pal), lb = nb(pal);
  ub.ao = 0.13; lb.ao = 0.13;
  const W = 1.56, D = 1.14;
  if (hz()) {
    /* Massive hydraulic toothed demolition / bear-trap crusher jaw with interlocking tungsten fangs & furnace core! */
    ub.tbox('P', W, 0.16, D, 0.88, 0.92, 0, 0.12, D * 0.5);
    ub.rbox('PD', W * 0.84, 0.1, D * 0.78, 0, 0.22, D * 0.46, 0.03);
    lb.tbox('SD', W + 0.06, 0.15, D + 0.04, 0.9, 0.94, 0, -0.1, D * 0.5);
    lb.gbox('G', 2.4, W * 0.72, 0.055, D * 0.68, 0, -0.01, D * 0.48);
    /* Interlocking front & side tungsten fang teeth (`'L'`) along both jaws! */
    for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) * (W / 6.2);
      ub.cone('L', 0.085, 0.22, 4, x, -0.04, D - 0.04, Math.PI);
      if (i < 5) lb.cone('L', 0.085, 0.22, 4, (i - 2) * (W / 6.2), 0.05, D, 0);
    }
    for (const s of [1, -1]) for (let k = 0; k < 3; k++) {
      const z = 0.28 + k * 0.28;
      ub.cone('L', 0.075, 0.19, 4, s * (W * 0.48), -0.03, z, Math.PI);
      lb.cone('L', 0.075, 0.19, 4, s * (W * 0.48), 0.04, z + 0.14, 0);
    }
  } else {
    /* Giant cast-iron Belgian waffle maker with deep 4x3 grid pockets, golden-baked waffle, melting butter, and baker's handle! */
    ub.rbox(iron, W, 0.16, D, 0, 0.13, D * 0.5, 0.05);
    ub.rbox(ironL, W * 0.88, 0.07, D * 0.86, 0, 0.23, D * 0.5, 0.03);
    ub.torus(brass, 0.22, 0.03, 0, 0.27, D * 0.5, H, 0, 0, 14);
    /* Classic twin-rod brass & red wooden waffle-iron flip handle projecting out the front lip! */
    ub.sym((s) => ub.cyl(brass, 0.032, 0.032, 0.26, 6, s * 0.22, 0.13, D + 0.12, H));
    ub.axle(red, 0.068, 0.62, 10, 0, 0.13, D + 0.25);

    lb.rbox(iron, W + 0.04, 0.15, D + 0.04, 0, -0.1, D * 0.5, 0.05);
    /* Glowing golden Belgian waffle slab + deep square waffle grid ribs + melting butter pat on the lower grid! */
    lb.rbox(waffle, W * 0.88, 0.09, D * 0.86, 0, 0.01, D * 0.5, 0.03);
    for (let ix = -1.5; ix <= 1.5; ix += 1) {
      ub.box(ironL, 0.055, 0.07, D * 0.82, ix * 0.32, 0.02, D * 0.5);
      lb.box(0xb87424, 0.05, 0.055, D * 0.84, ix * 0.32, 0.055, D * 0.5);
    }
    for (let iz = 0; iz < 3; iz++) {
      const z = 0.24 + iz * 0.32;
      ub.box(ironL, W * 0.84, 0.07, 0.055, 0, 0.02, z);
      lb.box(0xb87424, W * 0.86, 0.055, 0.05, 0, 0.055, z);
    }
    lb.rbox(butter, 0.32, 0.065, 0.3, 0.14, 0.08, D * 0.56, 0.02, 0, 0.35, 0);
    for (let i = 0; i < 4; i++) lb.ball(0xc87822, 0.055, 0, (pr(i) - 0.5) * 0.9, -0.02, D + 0.02, 1, 1.5, 0.8);
  }
  put(upper, ub.build(mat));
  put(lower, lb.build(mat));
  upper.rotation.x = -0.24;
  lower.rotation.x = 0.08;

  /* Four scrappy, wide-planted crawler legs (`walkerLeg`) so the chassis prowls low and springs into its clamp-lunge! */
  const defs = [];
  for (const sz of [1, -1]) for (const sx of [1, -1]) {
    defs.push({
      hip: [sx * 0.72, hy, sz * 0.58],
      home: [sx * 1.18, 0.18, sz * 0.88],
      L1, L2, r: 0.22,
      bend: [sx * 0.92, -0.34, sz * 0.44],
    });
  }
  const legs = defs.map((d) => walkerLeg(group, pal, mat, d, {
    upper: (u) => {
      u.rbox(hz() ? 'S' : ironL, 0.28, L1, 0.3, 0, -L1 / 2, 0, 0.06);
      u.rbox(brass, 0.31, 0.1, 0.32, 0, -L1 * 0.45, 0, 0.03);
      piston(u, 0, -L1 * 0.5, -0.17, 0.44);
      u.axle('K', 0.14, 0.36, 8, 0, 0, 0).axle('K', 0.13, 0.34, 8, 0, -L1, 0);
      return u;
    },
    lower: (u) => {
      u.rbox(hz() ? 'PD' : red, 0.22, L2, 0.24, 0, -L2 / 2, 0, 0.05);
      u.rbox(brass, 0.26, 0.16, 0.27, 0, -L2 + 0.12, 0, 0.04);
      return u;
    },
    foot: (u) => {
      u.rbox(hz() ? 'K' : iron, 0.42, 0.16, 0.52, 0, -0.08, 0.08, 0.04);
      for (const i of [-1, 0, 1]) u.cone(hz() ? 'L' : brass, 0.065, 0.18, 4, i * 0.12, -0.11, 0.36, H);
      return u;
    },
  }));

  return {
    group, hipY, seatCap: 0.22, kind: 'walker', mount: 'quad', body,
    jaw: { upper, lower },
    walker: { legs, stepLen: 0.62, stepHeight: 0.22, stepTime: 0.22, gait: [[0, 3], [1, 2]], rock: 0.04, yawK: 1.2 },
  };
}

export const EXOTIC_LEGS_2 = { skillet: skilletLegs, orbit: hotpotLegs, waffle: waffleLegs };
