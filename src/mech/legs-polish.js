// @ts-check
// Three-tier limb sculpting, surface-snapped leg & chassis fittings, and non-walker detail dressing.
// Kept in its own module so builders.js, species-build.js and detail.js stay focused and compact.
import * as THREE from 'three';
import { Builder } from '../gfx/build.js';
import { Theme } from '../core/theme.js';
import { surface, plates, fuse } from './detail.js';

const H = Math.PI / 2, TAU = Math.PI * 2;
const hz = () => Theme.idx === 1;
const nb = (pal) => new Builder(pal);
const AX2 = [[1, 2], [0, 2], [0, 1]];
const getC = (v, i) => (i === 0 ? v.x : i === 1 ? v.y : v.z);

// Exact outermost surface hit on `S` along `axis` (0=X, 1=Y, 2=Z) at in-plane coords (u, v) on the `sign` (+1/-1) side.
function surfHit(S, axis, u, v, sign) {
  const [iu, iv] = AX2[axis];
  let best = null, bw = -Infinity;
  for (let i = 0; i < S.tris.length; i++) {
    const T = S.tris[i];
    const ax = getC(T.a, iu), ay = getC(T.a, iv), bx = getC(T.b, iu), by = getC(T.b, iv), cx = getC(T.c, iu), cy = getC(T.c, iv);
    const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(d) < 1e-8) continue;
    const l1 = ((by - cy) * (u - cx) + (cx - bx) * (v - cy)) / d;
    const l2 = ((cy - ay) * (u - cx) + (ax - cx) * (v - cy)) / d;
    const l3 = 1 - l1 - l2;
    if (l1 < -0.002 || l2 < -0.002 || l3 < -0.002) continue;
    const w = (getC(T.a, axis) * l1 + getC(T.b, axis) * l2 + getC(T.c, axis) * l3) * sign;
    if (w > bw) { bw = w; best = T; }
  }
  if (!best) return null;
  const p = new THREE.Vector3();
  p.setComponent(axis, bw * sign);
  p.setComponent(iu, u);
  p.setComponent(iv, v);
  return { p, n: best.n, fw: best.fw };
}

// Search a small grid around (u, v) so curved/tapered hulls still find a clean surface contact.
function surfNear(S, axis, u, v, sign, du = 0.14, dv = 0.14) {
  for (const [ou, ov] of [[0, 0], [0, -dv], [0, dv], [-du, 0], [du, 0], [-du, -dv], [du, -dv]]) {
    const h = surfHit(S, axis, u + ou, v + ov, sign);
    if (h) return h;
  }
  return null;
}

const LIMB = (r0, r1, L) => [[r0 * 0.72, 0], [r0, L * 0.2], [r0 * 0.96, L * 0.56], [r1, L * 0.88], [r1 * 0.74, L], [0, L * 1.01]];

// ---------------------------------------------------------------------------------------------
// Three-tier upper & lower limb builders for the 22 species walker sets (species-build.js genLegs).
// Replaces bare 1-lathe tubes and protruding brown K logs with recessed joints, patella housings,
// War armour shells + actuators, and Market culinary/creature cuffs.
export function sculptGenUpper(u, P, col, colL) {
  const { L1, r } = P, war = hz();
  if (war) {
    u.box('K', r * 1.05, L1 * 0.92, r * 1.1, 0, -L1 * 0.48, 0);
    if (P.flat !== undefined) {
      u.cbox('P', r * 2.25, L1 * 0.82, r * 1.5, 0, -L1 * 0.46, 0, 0.04);
      u.box('PD', r * 2.3, 0.06, r * 1.54, 0, -L1 * 0.24, 0);
    } else {
      u.lathe('P', LIMB(r * 1.22, r * 0.98, L1 * 0.92), 10, 0, -0.02, 0, Math.PI, 0, 0, 0.95, 1.06);
      u.cbox('PD', r * 1.55, L1 * 0.44, r * 0.7, 0, -L1 * 0.42, r * 0.62, 0.03);
    }
    u.sym((s) => u.box('L', 0.045, 0.05, 0.05, s * (r * 0.82), -L1 * 0.36, r * 0.55));
    /* Recessed knee drum + capped pins instead of an oversized sticking-out log. */
    u.axle('K', r * 0.52, r * 1.62, 8, 0, -L1, 0);
    u.axle('L', r * 0.3, r * 1.78, 6, 0, -L1, 0);
  } else {
    if (P.flat !== undefined) {
      u.rbox(col, r * 2.2, L1, r * 1.44, 0, -L1 / 2, 0, 0.06);
      u.rbox(colL, r * 1.8, 0.07, r * 1.48, 0, -L1 * 0.28, 0, 0.02);
    } else {
      u.lathe(col, LIMB(r * 1.24, r * 1.0, L1), 10, 0, 0.02, 0, Math.PI, 0, 0, 0.96, 1.05);
      u.ball(colL, r * 0.68, 0, 0, -L1 * 0.42, r * 0.52, 0.95, 1.25, 0.55);
    }
    /* Compact joint collar tucked inside the limb contour. */
    u.axle('K', r * 0.42, r * 1.45, 8, 0, -L1, 0);
    u.sym((s) => u.ball(colL, r * 0.26, 0, s * r * 0.74, -L1, 0, 0.6, 1, 1));
  }
  return u;
}

export function sculptGenLower(u, P, col, colL, fc, CREAM) {
  const { L2, r } = P, war = hz();
  if (P.foot === 'curl') {
    for (let i = 0; i < 7; i++) {
      const t = i / 6, rr = r * (1.05 - t * 0.55), bow = Math.sin(t * Math.PI) * 0.16;
      u.ball(i % 2 ? colL : col, rr, 1, 0, -L2 * t, bow, 1, 1.25, 1);
      if (i < 6) u.ball(fc(CREAM, 'L'), 0.055, 0, 0, -L2 * (t + 0.08), bow - rr * 0.9);
      if (war && i % 2 === 0 && i < 6) u.torus('K', rr * 0.94, 0.024, 0, -L2 * t, bow, H, 0, 0, 8);
    }
    return u;
  }
  if (P.foot === 'tip') {
    u.lathe(war ? 'P' : col, [[r, 0], [r * 1.12, L2 * 0.2], [r * 0.74, L2 * 0.7], [r * 0.32, L2], [0, L2 * 1.01]], 8, 0, 0, 0, Math.PI);
    for (let i = 0; i < 4; i++) {
      if (war) u.cbox('PD', r * 1.35 * (1 - i * 0.14), 0.07, r * 0.8, 0, -L2 * (0.18 + i * 0.18), r * 0.52, 0.015);
      else u.ball(colL, 0.052, 0, 0, -L2 * (0.2 + i * 0.18), r * 0.82);
    }
    return u;
  }
  if (war) {
    u.box('K', r * 0.92, L2 * 0.94, r * 0.96, 0, -L2 * 0.48, 0);
    if (P.flat !== undefined) {
      u.cbox('P', r * 2.04, L2 * 0.88, r * 1.34, 0, -L2 * 0.48, 0, 0.04);
      u.box('L', r * 2.08, 0.05, r * 1.38, 0, -L2 * 0.72, 0);
    } else {
      u.lathe('P', LIMB(r * 1.02, r * 0.88, L2 * 0.94), 10, 0, 0, 0, Math.PI);
      /* Sculpted shin greave + rear calf actuator piston. */
      u.cbox('PD', r * 1.48, L2 * 0.52, r * 0.58, 0, -L2 * 0.42, r * 0.68, 0.025);
      u.cyl('L', Math.max(0.024, r * 0.18), Math.max(0.024, r * 0.18), L2 * 0.52, 6, 0, -L2 * 0.44, -r * 0.78);
      u.cyl('K', Math.max(0.038, r * 0.28), Math.max(0.038, r * 0.28), L2 * 0.26, 6, 0, -L2 * 0.6, -r * 0.78);
    }
    u.cbox('K', r * 1.65, 0.08, r * 1.65, 0, -L2 * 0.88, 0, 0.02);
  } else {
    if (P.flat !== undefined) {
      u.rbox(col, r * 2.0, L2, r * 1.32, 0, -L2 / 2, 0, 0.05);
      u.box(colL, r * 2.04, 0.055, r * 1.36, 0, -L2 * 0.72, 0);
    } else {
      u.lathe(col, LIMB(r * 1.02, r * 0.9, L2), 10, 0, 0, 0, Math.PI);
      u.rbox('SD', r * 1.45, L2 * 0.18, r * 0.55, 0, -L2 * 0.22, r * 0.62, 0.04);
      u.torus(colL, r * 0.96, Math.max(0.026, r * 0.14), 0, -L2 * 0.78, 0, H, 0, 0, 10);
    }
  }
  return u;
}

// ---------------------------------------------------------------------------------------------
// Complete per-chassis trim table covering ALL 32 walker legs (previously 17 fell back to one generic ring).
const LEG_FIT = {
  legs_biped: { knee: 'pad', shin: 'band', foot: 'sole', c: [0xc8a070, 'L'] },
  legs_rj: { knee: 'spike', shin: 'fin', foot: 'spur', c: [0x8dff6a, 'G'] },
  legs_quad: { knee: 'plate', shin: 'stripe', foot: 'toecap', c: [0xd8442f, 'B'] },
  legs_hex: { knee: 'ring', shin: 'band', foot: 'claws', c: [0xffb060, 'R'] },
  legs_tripod: { knee: 'bolt', shin: 'laces', foot: 'cuff', c: [0xfff1d0, 'W'] },
  legs_trot: { knee: 'pad', shin: 'spats', foot: 'toecap', c: [0x9a6a34, 'K'] },
  legs_ostrich: { knee: 'ring', shin: 'laces', foot: 'claws', c: [0xffd84a, 'L'] },
  legs_crab: { knee: 'spike', shin: 'stripe', foot: 'cuff', c: [0xff8a5a, 'R'] },
  legs_flipper: { knee: 'pad', shin: 'band', foot: 'sole', c: [0x6fd0ff, 'G'] },
  legs_waddle: { knee: 'pad', shin: 'spats', foot: 'toecap', c: [0xffd84a, 'L'] },
  legs_paddle: { knee: 'plate', shin: 'band', foot: 'cuff', c: [0x7a4a22, 'K'] },
  legs_hopper: { knee: 'pad', shin: 'fin', foot: 'spur', c: [0xff8ab0, 'B'] },
  legs_pillar: { knee: 'plate', shin: 'laces', foot: 'sole', c: [0xfff1d0, 'W'] },
  legs_tentacle: { knee: 'ring', shin: 'none', foot: 'none', c: [0xffd84a, 'G'] },
  legs_slab: { knee: 'plate', shin: 'stripe', foot: 'sole', c: [0xfff6e8, 'W'] },
  /* Third-wave species walkers: each gets its own distinct silhouette accent. */
  legs_lynx: { knee: 'pad', shin: 'laces', foot: 'claws', c: [0xfff0a0, 'W'] },
  legs_cheetah: { knee: 'spike', shin: 'stripe', foot: 'spur', c: [0xf2b632, 'B'] },
  legs_axolotl: { knee: 'pad', shin: 'band', foot: 'cuff', c: [0xff8fb0, 'L'] },
  legs_lobster: { knee: 'plate', shin: 'stripe', foot: 'none', c: [0xffb060, 'B'] },
  legs_salamander: { knee: 'ring', shin: 'stripe', foot: 'cuff', c: [0x8fd05a, 'W'] },
  legs_gecko: { knee: 'pad', shin: 'band', foot: 'toecap', c: [0xd8442f, 'B'] },
  legs_chameleon: { knee: 'bolt', shin: 'laces', foot: 'cuff', c: [0xd8442f, 'G'] },
  legs_walrus: { knee: 'plate', shin: 'spats', foot: 'sole', c: [0xffd84a, 'W'] },
  legs_porcupine: { knee: 'spike', shin: 'band', foot: 'toecap', c: [0xd8442f, 'B'] },
  legs_yeti: { knee: 'plate', shin: 'spats', foot: 'sole', c: [0xdff4ff, 'L'] },
  legs_mantis: { knee: 'spike', shin: 'fin', foot: 'spur', c: [0x7fe0a0, 'G'] },
  legs_otter: { knee: 'pad', shin: 'band', foot: 'cuff', c: [0x9ae8ff, 'L'] },
  legs_sheep: { knee: 'pad', shin: 'spats', foot: 'cuff', c: [0xfffbe8, 'L'] },
  legs_fox: { knee: 'pad', shin: 'laces', foot: 'toecap', c: [0xe6c070, 'W'] },
  legs_goat: { knee: 'plate', shin: 'band', foot: 'sole', c: [0xc89a4a, 'L'] },
};

const nodeBox = (n) => {
  n.updateMatrixWorld(true);
  const bx = new THREE.Box3().setFromObject(n);
  if (bx.isEmpty()) return null;
  return bx.applyMatrix4(n.matrixWorld.clone().invert());
};

export function fitLegPart(id, L, pal, mat) {
  const war = hz();
  if (L.walker) {
    const F = LEG_FIT[id] || { knee: 'pad', shin: 'band', foot: 'cuff', c: [0xfff1d0, 'L'] };
    const col = war ? F.c[1] : F.c[0];
    let knee = F.knee, foot = F.foot;
    if (!war) {
      if (knee === 'spike') knee = 'bobble';
      if (foot === 'claws') foot = 'bow';
      if (foot === 'spur') foot = 'heel';
    }
    for (const d of L.walker.legs) {
      const L2 = d.L2, R = d.r ? d.r * 0.95 : L2 * 0.16 + 0.05, u = nb(pal);
      /* On reverse-joint legs (bend[2] < 0), local +Z points aft (out the hock) and local -Z points forward.
         Keep knee caps on +Z (the convex joint tip), and point aerodynamic fins aft (+Z on RJ, -Z on standard). */
      const rev = d.bend && d.bend[2] < -0.5;
      const finZ = rev ? R * 1.12 : -R * 1.18;
      const frontZ = rev ? -R * 0.98 : R * 0.98;
      switch (knee) {
        case 'pad': u.rbox(col, R * 1.65, R * 1.5, R * 0.7, 0, -R * 0.1, R * 0.82, 0.04); break;
        case 'spike': u.cone(col, R * 0.52, R * 1.85, 5, 0, -R * 0.05, R * 1.15, H); u.cbox('K', R * 1.3, R * 1.1, R * 0.5, 0, -R * 0.05, R * 0.75, 0.02); break;
        case 'bobble': u.ball(col, R * 0.64, 0, 0, -R * 0.06, R * 0.96, 1, 1, 0.75); u.ball(0xffffff, R * 0.3, 0, 0, R * 0.18, R * 1.32); break;
        case 'plate': u.cbox(col, R * 1.95, R * 1.75, 0.065, 0, -R * 0.18, R * 0.95, 0.02); if (war) u.sym((s) => u.box('K', 0.04, 0.04, 0.04, s * R * 0.7, -R * 0.18, R * 1.0)); break;
        case 'ring': u.torus(col, R * 1.08, 0.032, 0, -R * 0.12, 0, H); break;
        case 'bolt': u.sym((s) => u.cyl(col, R * 0.42, R * 0.42, 0.07, 6, s * (R * 0.92), -R * 0.05, 0, 0, 0, H)); break;
      }
      switch (F.shin) {
        case 'band': u.torus(col, R * 1.04, 0.028, 0, -L2 * 0.5, 0, H); break;
        case 'stripe': u.box(col, R * 0.44, L2 * 0.48, 0.03, 0, -L2 * 0.48, frontZ); break;
        case 'laces': for (let i = 0; i < 3; i++) u.box(col, R * 1.2, 0.03, 0.03, 0, -L2 * (0.35 + i * 0.14), frontZ, 0, 0, i % 2 ? 0.36 : -0.36); break;
        case 'fin': u.tbox(col, 0.045, L2 * 0.46, R * 1.05, 0.8, 0.45, 0, -L2 * 0.46, finZ); break;
        case 'spats': u.cyl(col, R * 1.08, R * 1.36, L2 * 0.22, 10, 0, -L2 * 0.84, 0); break;
      }
      d.lower.add(u.build(mat));
      const fb = foot === 'none' ? null : nodeBox(d.foot);
      if (fb) {
        const f = nb(pal), fx = fb.max.x - fb.min.x, fh = fb.max.y - fb.min.y, fz = fb.max.z - fb.min.z;
        const cx = (fb.min.x + fb.max.x) / 2, cz = (fb.min.z + fb.max.z) / 2;
        const yFloor = Math.max(-0.16, fb.min.y + 0.03);
        switch (foot) {
          case 'sole': f.rbox(col, fx * 1.03, 0.05, fz * 1.03, cx, yFloor, cz, 0.02); break;
          case 'toecap': f.rbox(col, fx * 0.86, fh * 0.44, fz * 0.28, cx, fb.min.y + fh * 0.28, fb.max.z - fz * 0.12, 0.04); break;
          case 'claws': for (const x of [-1, 0, 1]) f.cone('nail', 0.055, 0.2, 4, cx + x * fx * 0.28, fb.min.y + 0.08, fb.max.z + 0.04, H); break;
          case 'bow': f.sym((s) => f.ball(col, 0.08, 0, cx + s * 0.09, fb.max.y + 0.01, fb.max.z - fz * 0.3, 1.2, 0.8, 0.6)); f.ball(0xffffff, 0.045, 0, cx, fb.max.y + 0.01, fb.max.z - fz * 0.3); break;
          case 'cuff': f.torus(col, Math.min(fx, fz) * 0.38, 0.035, cx, fb.max.y - 0.04, cz, H); break;
          case 'spur': f.cone(col, 0.065, 0.24, 4, cx, fb.min.y + fh * 0.42, fb.min.z - 0.05, -H); break;
          case 'heel': f.ball(col, 0.09, 0, cx, fb.min.y + fh * 0.4, fb.min.z - 0.01, 1, 1, 0.7); break;
        }
        d.foot.add(f.build(mat));
      }
    }
    return;
  }

  /* Non-walker chassis: snap lamps, bumpers, and stowage directly onto real surface triangles of L.body.
     Never place poles at bounding-box corners in empty air or on top of the seated core footprint. */
  const body = L.body || L.group;
  const S = surface(body);
  if (!S.tris.length) return;
  const b = nb(pal);
  const w = S.max[0] - S.min[0], h = S.max[1] - S.min[1], d = S.max[2] - S.min[2];
  const cx = (S.min[0] + S.max[0]) / 2, yLow = S.min[1] + h * 0.34, zMid = (S.min[2] + S.max[2]) / 2;
  const col = war ? 'B' : 0xd8442f, trim = war ? 'L' : 0xfff1d0, glow = war ? 'G' : 0xffe08a;

  /* 1. Front surface-mounted headlamps or bumper pods (skipped on ring carriage where hoop runs in front). */
  if (L.kind !== 'ring') {
    for (const s of [1, -1]) {
      const fh = surfNear(S, 2, cx + s * Math.min(0.42, w * 0.24), yLow, 1, 0.12, 0.14);
      if (!fh) continue;
      const p = fh.p;
      b.cbox('K', 0.13, 0.1, 0.07, p.x, p.y, p.z + 0.015, 0.02);
      if (war) b.gbox(glow, 2.0, 0.08, 0.05, 0.04, p.x, p.y, p.z + 0.045);
      else b.ball(glow, 0.045, 0, p.x, p.y, p.z + 0.045, 1.1, 1, 0.6);
    }
  }

  /* 2. Flank grab-handles / marker bezels flush on real side hull faces. */
  for (const s of [1, -1]) {
    const sh = surfNear(S, 0, yLow, zMid + d * 0.08, s, 0.12, 0.18);
    if (!sh) continue;
    const p = sh.p;
    b.cbox(war ? 'K' : 'woodD', 0.05, 0.09, 0.24, p.x + s * 0.01, p.y, p.z, 0.015);
    if (war) b.gbox(glow, 1.8, 0.03, 0.04, 0.12, p.x + s * 0.032, p.y, p.z);
    else b.rbox(trim, 0.035, 0.05, 0.16, p.x + s * 0.028, p.y, p.z, 0.015);
  }

  /* 3. Rear stern tail-lights / tow shackle on wheeled, tracked, hover & cart hulls (skip slither/flyer tail cones). */
  if (L.kind === 'tread' || L.kind === 'wheel' || L.kind === 'hover') {
    for (const s of [1, -1]) {
      const rh = surfNear(S, 2, cx + s * Math.min(0.42, w * 0.24), yLow, -1, 0.12, 0.14);
      if (!rh) continue;
      const p = rh.p;
      b.cbox('K', 0.12, 0.08, 0.06, p.x, p.y, p.z - 0.01, 0.015);
      if (war) b.gbox('R', 1.8, 0.08, 0.04, 0.035, p.x, p.y, p.z - 0.035);
      else b.rbox(col, 0.08, 0.045, 0.035, p.x, p.y, p.z - 0.032, 0.012);
    }
  }

  fuse(body, b, mat);
}

// ---------------------------------------------------------------------------------------------
// Secondary/tertiary detail pass for non-walker leg chassis (called from detail.js layerSteps).
// Merged into L.body via fuse() so it costs 0 draw calls.
export function dressChassis(m, pal, mat) {
  const L = m.legs;
  if (!L || m.walker) return;
  const war = hz(), full = !!m.useTiers, body = L.body || L.group;
  if (!body) return;
  const S = surface(body);
  if (S.tris.length < 12) return;
  const b = nb(pal);
  b.ao = 0.12;
  const hipTop = (L.hipY || 1.3) / (body.scale.y || L.group.scale.y || 1) - 0.32;
  /* Place overlapping flank plates or culinary patches strictly below hipTop so nothing clips the seated core. */
  plates(S, b, {
    n: full ? 2 : 1,
    seed: 'ch_' + m.loadout.legs,
    w: war ? 0.28 : 0.22,
    h: war ? 0.16 : 0.14,
    th: 0.028,
    rows: 2,
    col: war ? 'PD' : 'cream',
    col2: war ? 'P' : 'tomato',
    bolt: war ? 'L' : 'woodD',
    patch: !war,
    keep: (p, n) => Math.abs(n.x) > 0.55 && Math.abs(n.y) < 0.5 && p.y < hipTop && p.y > S.min[1] + 0.12,
  });
  fuse(body, b, mat);
}
