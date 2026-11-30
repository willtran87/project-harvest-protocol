// @ts-check
// Bespoke Cozy (Market) and War (Horror) 3D models for exotic non-walking running gear:
//   screw   - Fusilli Screws / AUGER-DRIVE Twin (twin counter-rotating Archimedes screw cylinders)
//   top     - Lazy Susan / CYCLONE Gyro-Top (wide whirling turntable platter / saw-flywheel on a gyro spindle)
//   roller  - Dough Roller / CRUSHER Drum (extra-wide front rolling-pin / spiked steamroller drum + rear caster bogie)
// Kept in its own focused module (<30 KB) and merged into NEW_LEGS in src/mech/legs-new.js.
import * as THREE from 'three';
import { nb, hz, bolts, put } from './animal.js';
import { EXOTIC_LEGS_2 } from './legs-exotic2.js';
import { EXOTIC_LEGS_3 } from './legs-exotic3.js';
import { EXOTIC_LEGS_4 } from './legs-exotic4.js';

const H = Math.PI / 2, TAU = Math.PI * 2;
const m = (cozy, warKey = 'P') => (hz() ? warKey : cozy);
const node = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

function hip(b, y) {
  b.cyl('K', 0.44, 0.52, 0.22, 12, 0, y - 0.08, 0);
  b.torus('L', 0.46, 0.045, 0, y + 0.04, 0, H, 0, 0, 12);
  b.cyl('SD', 0.36, 0.44, 0.2, 12, 0, y + 0.09, 0);
}

// Continuous swept trapezoidal-section 3D helical blade along Z for crisp, gap-free Archimedes screws & fusilli spirals.
function helixGeo(hand, rIn, rOut, len, turns, segs, wBase, wTip, phase = 0) {
  const pts = [];
  const pushTri = (a, b, c) => { pts.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); };
  const pushQuad = (a, b, c, d) => { pushTri(a, b, c); pushTri(a, c, d); };
  const ringAt = (i) => {
    const u = i / segs, z = (u - 0.5) * len;
    const endK = Math.min(1, Math.min(u, 1 - u) * 7.0);
    const rO = rIn + (rOut - rIn) * (0.18 + 0.82 * endK);
    const a = phase + hand * u * turns * TAU, cs = Math.cos(a), sn = Math.sin(a);
    const hb = wBase * 0.5, ht = wTip * 0.5;
    return [
      [cs * rIn, sn * rIn, z - hb],
      [cs * rO, sn * rO, z - ht],
      [cs * rO, sn * rO, z + ht],
      [cs * rIn, sn * rIn, z + hb],
    ];
  };
  let prev = ringAt(0);
  pushQuad(prev[0], prev[3], prev[2], prev[1]);
  for (let i = 1; i <= segs; i++) {
    const cur = ringAt(i);
    for (let k = 0; k < 4; k++) {
      const nk = (k + 1) % 4;
      pushQuad(prev[k], cur[k], cur[nk], prev[nk]);
    }
    prev = cur;
  }
  pushQuad(prev[0], prev[1], prev[2], prev[3]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  geo.computeVertexNormals();
  return geo;
}

function buildAuger(pal, mat, s, rCore, rFlight, len) {
  const b = nb(pal);
  b.ao = 0.16;
  const pasta = m(0xf2be42, 'P'), pastaL = m(0xfff2c6, 'L'), pastaD = m(0xc47a1e, 'PD'), cap = m(0xd8553a, 'K');
  /* Chunky cylindrical core + sleek bullet-ogive nose & tail cones + axle journals. */
  b.tube(pastaD, rCore, len, 18, 0, 0, 0);
  for (const dir of [1, -1]) {
    b.lathe(cap, [[0, 0.42], [rCore * 0.58, 0.3], [rCore * 0.92, 0.14], [rCore, 0], [0, 0]], 16, 0, 0, dir * (len / 2), dir > 0 ? H : -H);
    b.tube('K', 0.13, 0.34, 10, 0, 0, dir * (len / 2 + 0.24));
    b.torus('L', 0.165, 0.032, 0, 0, dir * (len / 2 + 0.12), 0, 0, 0, 10);
  }
  if (hz()) {
    /* Heavy single-start industrial Archimedes steel auger with bevelled tungsten cutting rim + plasma bore nodes. */
    b._push(helixGeo(s, rCore - 0.03, rFlight - 0.03, len - 0.1, 2.75, 56, 0.2, 0.08), 'P', 0, 0, 0, 0, 0, 0, 0);
    b._push(helixGeo(s, rFlight - 0.07, rFlight, len - 0.12, 2.75, 56, 0.09, 0.045), 'L', 0, 0, 0, 0, 0, 0, 0);
    for (let i = 1; i < 8; i++) {
      const u = i / 8, z = (u - 0.5) * (len - 0.24), a = s * u * 2.75 * TAU + H * 0.5;
      b.gbox('G', 2.2, 0.06, 0.06, 0.14, Math.cos(a) * (rCore + 0.05), Math.sin(a) * (rCore + 0.05), z, 0, 0, a - H);
    }
  } else {
    /* Authentic double-helix golden fusilli corkscrew (two intertwined semolina ribbons + toasted golden edges & herb flecks)! */
    for (const [ph, col] of /** @type {[number, number][]} */ ([[0, pasta], [Math.PI, 0xe8a82e]])) {
      b._push(helixGeo(s, rCore - 0.03, rFlight - 0.025, len - 0.1, 2.35, 52, 0.19, 0.085, ph), col, 0, 0, 0, 0, 0, 0, 0);
      b._push(helixGeo(s, rFlight - 0.06, rFlight, len - 0.12, 2.35, 52, 0.085, 0.04, ph), pastaL, 0, 0, 0, 0, 0, 0, 0);
    }
    for (let i = 1; i < 10; i++) {
      const u = i / 10, z = (u - 0.5) * (len - 0.28), a = s * u * 2.35 * TAU + (i % 2) * Math.PI;
      b.ball(i % 3 === 0 ? 0xd8442f : 0x5da83c, 0.042, 0, Math.cos(a) * (rCore + 0.1), Math.sin(a) * (rCore + 0.1), z + 0.04);
    }
  }
  return b.build(mat);
}

// ---------------------------------------------------------------------------------------------
// 1. Fusilli Screws / AUGER-DRIVE Twin: wide, hunkered Archimedes screw-tank at standard enemy height (hipY = 1.88).
export function screwLegs(l, pal, mat) {
  const group = new THREE.Group();
  const hipY = 1.88, rCore = 0.36, rFlight = 0.58, cy = 0.59, sx = 1.14, len = 2.44;
  const b = nb(pal);
  const hull = m(0xd8553a, 'S'), trim = m(0xf4c44e, 'SL'), brass = m(0xd89a38, 'PD'), cream = m(0xfff4dc, 'L');

  /* Wide, muscular central extruder/gearbox hull meeting the core directly with zero skinny neck. */
  b.rbox(hull, 1.32, 0.48, 1.68, 0, 1.04, 0, 0.12);
  b.rbox(brass, 1.44, 0.13, 1.78, 0, 0.8, 0, 0.045);
  if (hz()) {
    b.tbox('P', 1.24, 0.58, 1.4, 0.8, 0.8, 0, 1.52, 0);
    b.cbox('PD', 1.1, 0.14, 1.24, 0, 1.26, 0, 0.04);
    b.gbox('G', 2.0, 0.62, 0.065, 0.05, 0, 1.04, 0.86);
    b.sym((s) => b.gbox('R', 1.8, 0.08, 0.06, 0.05, s * 0.46, 1.02, -0.86));
  } else {
    /* Rich marinara/copper pasta-extruder saddle with wide brass die collar, basil garnishes, and rear brass hand-crank! */
    b.lathe(hull, [[0, 0], [0.78, 0.04], [0.72, 0.34], [0.58, hipY - 1.16], [0, hipY - 1.12]], 16, 0, 1.16, 0, 0, 0, 0, 0.96, 1.08);
    b.torus(trim, 0.68, 0.052, 0, 1.42, 0, H, 0, 0, 16);
    b.sym((s) => b.ball(0x5da83c, 0.16, 0, s * 0.56, 1.24, 0.56, 1.45, 0.35, 0.95));
    b.torus(trim, 0.24, 0.038, 0, 1.12, -0.96, 0, 0, 0, 12);
    for (let i = 0; i < 4; i++) b.box(trim, 0.04, 0.44, 0.04, 0, 1.12, -0.96, 0, 0, (i * H) / 2);
  }
  hip(b, hipY);

  /* Heavy arched outrigger yokes, side protective fenders, and fore/aft pillow-block axle clamps. */
  b.sym((s) => {
    b.rbox(hz() ? 'PD' : trim, 0.4, 0.075, len * 0.8, s * sx, cy + rFlight + 0.05, 0, 0.03);
    b.cbox('SD', 0.62, 0.16, 0.42, s * 0.8, 1.08, 0, 0.035, 0, 0, s * -0.22);
    for (const dir of [1, -1]) {
      const z = dir * (len / 2 + 0.18);
      b.cbox(brass, 0.74, 0.18, 0.24, s * 0.78, 0.84, z * 0.82, 0.04, 0, dir * s * -0.24, s * -0.36);
      b.rbox('SD', 0.32, 0.34, 0.26, s * sx, cy + 0.04, z, 0.055);
      b.cyl('K', 0.18, 0.18, 0.28, 10, s * sx, cy, z, H);
      bolts(b, [[s * (sx + 0.11), cy + 0.14, z], [s * (sx - 0.11), cy + 0.14, z]], cream, 0.048);
    }
  });
  const body = put(group, b.build(mat));
  const left = put(group, buildAuger(pal, mat, 1, rCore, rFlight, len), sx, cy, 0);
  const right = put(group, buildAuger(pal, mat, -1, rCore, rFlight, len), -sx, cy, 0);
  return { group, hipY, kind: 'screw', mount: 'deck', seatCap: 0.22, body, screw: { left, right, r: rFlight } };
}

// ---------------------------------------------------------------------------------------------
// 2. Lazy Susan / CYCLONE Gyro-Top: exaggerated wide whirling banquet turntable / saw-flywheel (R = 1.68)
//    beneath a broad, sculpted gimbal bowl at standard enemy height (hipY = 1.72).
export function topLegs(l, pal, mat) {
  const group = new THREE.Group();
  const hipY = 1.72, py = 0.7, R = 1.68;
  const b = nb(pal);
  const wood = m(0x9c2e22, 'S'), gold = m(0xf2be42, 'L'), jade = m(0x6ec488, 'PD'), porcelain = m(0xfff6e8, 'PL');

  /* Heavy tapered gyro-spindle cone kissing the floor at y = 0.02 + 3 low-profile torsion skids. */
  b.lathe(m(0x5a1e16, 'K'), [[0, 0], [0.2, 0.05], [0.42, 0.24], [0.58, 0.54], [0, 0.58]], 16, 0, 0.02, 0);
  b.torus(gold, 0.44, 0.05, 0, 0.24, 0, H, 0, 0, 16);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + H;
    b.rbox(m(0xd89a38, 'SD'), 0.24, 0.09, 0.44, Math.sin(a) * 0.5, 0.06, Math.cos(a) * 0.5, 0.03, 0, a, 0);
  }
  /* Broad, flared upper stator bowl (r = 0.84 -> 0.56) supporting the seated core solidly with zero skinny neck. */
  if (hz()) {
    b.lathe('PD', [[0, 0], [0.84, 0.04], [0.78, 0.28], [0.64, 0.58], [0.54, hipY - (py + 0.16)], [0, hipY - (py + 0.12)]], 18, 0, py + 0.16, 0);
    b.torus('K', 0.78, 0.06, 0, py + 0.34, 0, H, 0, 0, 18);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.78;
      b.cbox('SD', 0.16, 0.44, 0.22, Math.sin(a) * 0.68, py + 0.46, Math.cos(a) * 0.68, 0.035, 0, a, 0);
      b.gbox('G', 2.2, 0.09, 0.2, 0.05, Math.sin(a) * 0.76, py + 0.46, Math.cos(a) * 0.76, 0, a, 0);
    }
  } else {
    b.lathe(porcelain, [[0, 0], [0.86, 0.04], [0.78, 0.3], [0.64, 0.58], [0.54, hipY - (py + 0.16)], [0, hipY - (py + 0.12)]], 18, 0, py + 0.16, 0);
    b.torus(gold, 0.8, 0.055, 0, py + 0.3, 0, H, 0, 0, 18);
    b.torus(wood, 0.66, 0.044, 0, py + 0.58, 0, H, 0, 0, 18);
  }
  hip(b, hipY);
  const body = put(group, b.build(mat));

  /* Exaggerated wide whirling platter (`R = 1.68`, outer blades/spoons to `1.88`) kept low at py = 0.70 clear of all arms. */
  const tilt = node(group, 0, py, 0), spin = node(tilt, 0, 0, 0), tb = nb(pal);
  tb.ao = 0.12;
  if (hz()) {
    /* Massive bevelled beyblade attack-ring + 10 swept reaper-saw teeth + recessed kinetic vents & 5 glowing arc nodes. */
    tb.lathe('P', [[0.46, -0.22], [R * 0.78, -0.14], [R, -0.02], [R * 0.94, 0.13], [0.78, 0.18], [0.46, -0.22]], 28, 0, 0, 0);
    tb.torus('PD', R * 0.96, 0.072, 0, 0.02, 0, H, 0, 0, 28);
    tb.torus('K', R * 0.74, 0.05, 0, 0.15, 0, H, 0, 0, 24);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU, sx2 = Math.sin(a), cz2 = Math.cos(a);
      tb.tbox('L', 0.24, 0.1, 0.52, 0.42, 0.65, sx2 * (R + 0.11), -0.01, cz2 * (R + 0.11), 0, a + 0.52, 0);
      tb.cbox('SD', 0.18, 0.08, 0.42, sx2 * (R * 0.8), 0.15, cz2 * (R * 0.8), 0.02, 0, a + 0.2, 0);
      if (i % 2 === 0) tb.gbox('G', 2.4, 0.28, 0.075, 0.1, sx2 * (R * 0.95), 0.09, cz2 * (R * 0.95), 0, a, 0);
    }
  } else {
    /* Grand crimson-lacquer & brass Lazy Susan banquet table ringed with 8 porcelain soup spoons & bamboo dim-sum steamers! */
    tb.lathe(wood, [[0.46, -0.2], [R * 0.82, -0.12], [R, 0.0], [R, 0.13], [0.78, 0.16], [0.46, -0.2]], 30, 0, 0, 0);
    tb.cyl(0xb83826, R * 0.93, R * 0.93, 0.055, 28, 0, 0.15, 0);
    tb.torus(gold, R, 0.06, 0, 0.08, 0, H, 0, 0, 30);
    tb.torus(gold, R * 0.88, 0.032, 0, 0.19, 0, H, 0, 0, 26);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU, sx2 = Math.sin(a), cz2 = Math.cos(a);
      /* Outward-fanned porcelain soup spoons projecting past the brass gallery rail (out to r = 1.88!). */
      tb.ball(porcelain, 0.18, 1, sx2 * (R + 0.12), 0.06, cz2 * (R + 0.12), 0.85, 0.4, 1.32);
      tb.rbox(porcelain, 0.08, 0.045, 0.34, sx2 * (R * 0.88), 0.14, cz2 * (R * 0.88), 0.015, 0, a, 0);
      /* Alternating bamboo steamer baskets with trio of dumplings & jade teacups around the outer banquet ring! */
      const da = a + H / 4, dx = Math.sin(da) * (R * 0.74), dz = Math.cos(da) * (R * 0.74);
      if (i % 2 === 0) {
        tb.cyl(0xd8a868, 0.22, 0.22, 0.11, 12, dx, 0.22, dz);
        tb.torus(0xa87638, 0.225, 0.022, dx, 0.27, dz, H, 0, 0, 12);
        for (let k = 0; k < 3; k++) {
          const ba = (k / 3) * TAU + a;
          tb.ball(porcelain, 0.075, 0, dx + Math.cos(ba) * 0.085, 0.29, dz + Math.sin(ba) * 0.085, 1, 0.8, 1);
        }
      } else {
        tb.cyl(jade, 0.17, 0.13, 0.11, 10, dx, 0.22, dz);
        tb.torus(gold, 0.17, 0.02, dx, 0.27, dz, H, 0, 0, 10);
      }
    }
  }
  put(spin, tb.build(mat));
  return { group, hipY, kind: 'top', mount: 'deck', seatCap: 0.22, body, top: { tilt, spin, r: R } };
}

// ---------------------------------------------------------------------------------------------
// 3. Dough Roller / CRUSHER Drum: colossal shoulder-wide front baker's rolling pin / spiked crusher drum
//    (R = 0.62, W = 2.44) carried in heavy swept side-yokes with sloped apron hull & twin rear tires.
export function rollerLegs(l, pal, mat) {
  const group = new THREE.Group();
  const hipY = 1.94, R = 0.61, W = 2.42, fz = 1.12, rr = 0.38, rz = -1.04;
  const b = nb(pal);
  const maple = m(0xe8af64, 'P'), mapleD = m(0xa46628, 'PD'), enamel = m(0xd8442f, 'S'), cream = m(0xfff6e6, 'L');

  /* Broad, muscular carriage deck + wide waist housing so the core sits solidly behind the giant front drum. */
  b.rbox(enamel, 1.44, 0.48, 1.58, 0, 1.08, -0.24, 0.12);
  b.rbox(mapleD, 1.56, 0.13, 1.68, 0, 0.82, -0.24, 0.045);
  if (hz()) {
    b.tbox('P', 1.26, 0.62, 1.3, 0.8, 0.8, 0, 1.54, -0.08);
    b.rbox('SD', 1.08, 0.36, 0.58, 0, 1.24, -0.88, 0.06);
    b.sym((s) => b.gbox('R', 1.8, 0.11, 0.06, 0.05, s * 0.48, 1.04, -1.04));
  } else {
    b.lathe(enamel, [[0, 0], [0.78, 0.04], [0.72, 0.34], [0.58, hipY - 1.18], [0, hipY - 1.14]], 16, 0, 1.18, -0.06, 0, 0, 0, 0.96, 1.06);
    b.torus(cream, 0.68, 0.05, 0, 1.44, -0.06, H, 0, 0, 16);
    /* Rear stainless flour-sifter hopper + twin butter-stick counterweights. */
    b.cyl(cream, 0.3, 0.3, 0.44, 12, 0, 1.42, -0.84);
    b.torus(mapleD, 0.31, 0.034, 0, 1.61, -0.84, H, 0, 0, 12);
    b.sym((s) => b.rbox(0xffdf6b, 0.22, 0.14, 0.38, s * 0.48, 1.32, -0.78, 0.03));
  }
  hip(b, hipY);

  /* Full-width dough/mud scraper bar + heavy swept side-yokes clamping the giant front drum at ±1.34! */
  b.rbox(hz() ? 'L' : cream, W + 0.06, 0.1, 0.16, 0, R + 0.44, fz - 0.38, 0.03, 0.38);
  b.rbox('SD', W + 0.14, 0.13, 0.22, 0, R + 0.52, fz - 0.46, 0.035);
  b.sym((s) => {
    const yx = s * (W / 2 + 0.13);
    b.cbox(enamel, 0.25, 0.26, 1.44, s * 1.02, 0.94, 0.36, 0.05, 0.22, s * 0.32, 0);
    b.rbox('SD', 0.24, 0.48, 0.46, yx, R + 0.12, fz, 0.055);
    b.cyl('L', 0.055, 0.055, 0.44, 8, yx, R + 0.42, fz - 0.1, -0.26);
    b.cyl('K', 0.09, 0.09, 0.22, 8, yx, R + 0.52, fz - 0.13, -0.26);
    if (!hz()) {
      /* Exaggerated classic red wooden baker's rolling-pin handles sticking proudly out on both sides! */
      b.axle(cream, 0.11, 0.16, 10, s * (W / 2 + 0.26), R, fz);
      b.axle(enamel, 0.16, 0.44, 12, s * (W / 2 + 0.48), R, fz);
      b.ball(enamel, 0.17, 1, s * (W / 2 + 0.7), R, fz);
    } else {
      b.axle('K', 0.22, 0.26, 12, s * (W / 2 + 0.22), R, fz);
      b.gbox('G', 2.0, 0.055, 0.14, 0.26, s * (W / 2 + 0.28), R + 0.2, fz);
    }
    b.rbox('SD', 0.3, 0.38, 0.4, s * 0.62, rr + 0.26, rz, 0.045);
    b.rbox(mapleD, 0.38, 0.1, 0.84, s * 0.62, rr * 2 + 0.08, rz, 0.035);
  });
  const body = put(group, b.build(mat));

  /* Colossal front cylinder (`drum`, R = 0.62, W = 2.44) + twin rear caster wheels (`rear`). */
  const db = nb(pal);
  db.ao = 0.15;
  db.axle(maple, R - (hz() ? 0.045 : 0.015), W, 28, 0, 0, 0);
  db.sym((s) => {
    db.torus(mapleD, R - 0.05, 0.055, s * (W / 2 - 0.06), 0, 0, 0, H, 0, 24);
    db.axle('K', R * 0.44, 0.14, 12, s * (W / 2 + 0.02), 0, 0);
  });
  if (hz()) {
    /* Dual serrated crusher rings + 5 staggered lanes of heavy pyramidal sheep's-foot spikes! */
    for (const x of [-0.42, 0.42]) {
      db.torus('PD', R - 0.01, 0.05, x, 0, 0, 0, H, 0, 24);
      db.torus('G', R + 0.01, 0.022, x, 0, 0, 0, H, 0, 22);
    }
    const NC = 16;
    for (let i = 0; i < NC; i++) {
      const a = (i / NC) * TAU, cs = Math.cos(a), sn = Math.sin(a);
      for (const lane of (i % 2 === 0 ? [-0.98, 0, 0.98] : [-0.68, 0.68])) {
        db.tbox('L', 0.22, 0.11, 0.18, 0.55, 0.55, lane, cs * (R - 0.01), sn * (R - 0.01), a, 0, 0);
      }
    }
  } else {
    /* Turned maple rolling pin wrapped in golden lattice pastry bands & dusted flour rings! */
    for (const x of [-0.78, 0, 0.78]) db.torus(cream, R - 0.012, 0.038, x, 0, 0, 0, H, 0, 24);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU, cs = Math.cos(a), sn = Math.sin(a);
      for (const lane of (i % 2 === 0 ? [-0.54, 0.54] : [0])) {
        db.rbox(i % 2 ? 0xf6d88c : cream, 0.52, 0.048, 0.19, lane, cs * (R - 0.005), sn * (R - 0.005), 0.02, a, 0.26 * (i % 2 ? 1 : -1), 0);
      }
    }
  }
  const drum = put(group, db.build(mat), 0, R, fz);

  const rear = [1, -1].map((s) => {
    const wb = nb(pal);
    wb.ao = 0.12;
    wb.axle(m(0x5a3a22, 'K'), rr, 0.24, 14, 0, 0, 0);
    wb.axle(cream, rr * 0.42, 0.28, 8, 0, 0, 0);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      wb.box(mapleD, 0.18, 0.055, rr * 0.84, 0, Math.cos(a) * rr * 0.42, Math.sin(a) * rr * 0.42, a + H);
    }
    return put(group, wb.build(mat), s * 0.62, rr, rz);
  });

  return { group, hipY, kind: 'roller', mount: 'deck', seatCap: 0.22, body, roller: { drum, rear, r: R, rr } };
}

export const EXOTIC_LEGS = { screw: screwLegs, top: topLegs, roller: rollerLegs, ...EXOTIC_LEGS_2, ...EXOTIC_LEGS_3, ...EXOTIC_LEGS_4 };
