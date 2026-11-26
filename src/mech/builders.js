// Weapon, back-unit and drone models. Chassis parts (legs, cores, heads, arms) live in animal.js.
// Forward is +Z, up is +Y. Food colour keys (wood, crust, pot, ...) resolve to plate in the war layer.
import * as THREE from 'three';
import { Builder } from '../gfx/build.js';
import { ANIMAL } from './animal.js';
import { Theme } from '../core/theme.js';

const H = Math.PI / 2, TAU = Math.PI * 2;
const hz = () => Theme.idx === 1;
const nb = (pal) => new Builder(pal);
const put = (parent, built, x = 0, y = 0, z = 0) => { built.position.set(x, y, z); parent.add(built); return built; };
const bolts = (b, pts, key = 'L', s = 0.05) => { for (const [x, y, z] of pts) b.box(key, s, s, s, x, y, z); };
const rings = (b, key, r, z0, n, dz, tube = 0.025) => { for (let i = 0; i < n; i++) b.torus(key, r, tube, 0, 0, z0 + i * dz, 0, 0, 0, 8); };
// Wrist mount shared by every weapon.
const mount = (b, w = 0.26, h = 0.3, len = 0.7) => b.cbox('M', w, h, len, 0, 0, len / 2 - 0.05, 0.05).box('K', w + 0.04, h * 0.5, 0.12, 0, 0, 0.02).sym((s) => bolts(b, [[s * (w / 2 + 0.01), h * 0.2, 0.2], [s * (w / 2 + 0.01), h * 0.2, len - 0.2]]));

// =====================================================================
// WEAPONS -> { group, muzzle:[x,y,z], spin? }
// =====================================================================
// Pepper grinder / autocannon
function w_auto(pal, mat) {
  const b = nb(pal);
  mount(b);
  b.cbox('A', 0.3, 0.14, 0.5, 0, 0.2, 0.28, 0.04);
  b.cyl('wood', 0.13, 0.16, 0.3, 8, 0, 0.36, 0.1); b.ball('woodD', 0.1, 0, 0, 0.56, 0.1); b.cyl('L', 0.14, 0.14, 0.04, 8, 0, 0.3, 0.1);
  b.tube('K', 0.07, 0.9, 8, 0, 0.02, 1.0);
  b.tube('M', 0.11, 0.5, 8, 0, 0.02, 0.86); for (let i = 0; i < 4; i++) b.box('K', 0.24, 0.04, 0.06, 0, 0.02, 0.7 + i * 0.1);
  b.tube('L', 0.1, 0.16, 8, 0, 0.02, 1.42); b.box('K', 0.24, 0.04, 0.06, 0, 0.02, 1.42);
  b.cbox('K', 0.16, 0.32, 0.22, 0, -0.27, 0.3, 0.03); b.box('W', 0.17, 0.05, 0.23, 0, -0.34, 0.3);
  b.box('B', 0.28, 0.06, 0.2, 0, 0.28, 0.5); b.box('L', 0.03, 0.1, 0.03, 0, 0.34, 0.58);
  return { group: b.build(mat), muzzle: [0, 0.02, 1.52] };
}
// Toothpick gun / needler SMG
function w_needle(pal, mat) {
  const b = nb(pal);
  mount(b, 0.22, 0.26, 0.6);
  b.cbox('A', 0.26, 0.12, 0.44, 0, 0.18, 0.26, 0.03);
  for (const [x, y] of [[0.06, 0.05], [-0.06, 0.05], [0, -0.05]]) { b.tube('K', 0.03, 0.7, 6, x, y, 0.86); b.cone(hz() ? 'L' : 'pick', 0.03, 0.14, 5, x, y, 1.26, H); }
  b.tube('L', 0.12, 0.06, 8, 0, 0.02, 0.6); b.tube('L', 0.12, 0.06, 8, 0, 0.02, 1.0);
  b.cyl(hz() ? 'K' : 'wood', 0.16, 0.16, 0.14, 10, 0, -0.24, 0.26, 0, 0, H); b.cyl('L', 0.05, 0.05, 0.18, 6, 0, -0.24, 0.26, 0, 0, H);
  b.gbox('G', 1.6, 0.04, 0.04, 0.2, 0, 0.26, 0.3);
  return { group: b.build(mat), muzzle: [0, 0.02, 1.34] };
}
// Salt shaker / burst rifle
function w_burst(pal, mat) {
  const b = nb(pal);
  mount(b, 0.26, 0.32, 0.8);
  b.cbox('A', 0.3, 0.16, 0.7, 0, 0.22, 0.36, 0.04);
  b.box('B', 0.32, 0.05, 0.3, 0, 0.3, 0.2);
  b.tube('K', 0.06, 1.2, 8, 0, 0.04, 1.3);
  b.cbox('M', 0.2, 0.2, 0.7, 0, 0.04, 1.06, 0.04); for (let i = 0; i < 5; i++) b.gbox('G', 1.2, 0.21, 0.03, 0.05, 0, 0.04, 0.8 + i * 0.13);
  b.cyl(hz() ? 'L' : 'cream', 0.1, 0.12, 0.18, 8, 0, 0.04, 1.86, H); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; bolts(b, [[Math.cos(a) * 0.06, 0.04 + Math.sin(a) * 0.06, 1.96]], 'K', 0.03); }
  b.tube('L', 0.045, 0.5, 6, 0, 0.38, 0.4); b.gtube('G', 2.2, 0.03, 0.03, 6, 0, 0.38, 0.66); b.box('K', 0.05, 0.1, 0.05, 0, 0.32, 0.3);
  b.cbox('K', 0.14, 0.34, 0.2, 0, -0.3, 0.36, 0.03, 0.2);
  return { group: b.build(mat), muzzle: [0, 0.04, 1.96] };
}
// Popcorn popper / flak gun
function w_flak(pal, mat) {
  const b = nb(pal);
  mount(b, 0.42, 0.3, 0.6);
  b.sym((s) => { b.tube('K', 0.1, 0.72, 8, s * 0.11, 0.02, 0.9); b.tube('L', 0.12, 0.06, 8, s * 0.11, 0.02, 1.24); b.tube('M', 0.115, 0.1, 8, s * 0.11, 0.02, 0.66); });
  b.cbox('B', 0.46, 0.1, 0.3, 0, 0.2, 0.3, 0.03);
  b.cbox('A', 0.48, 0.14, 0.24, 0, -0.12, 0.8, 0.04); b.box('K', 0.5, 0.04, 0.04, 0, -0.12, 0.74); b.box('K', 0.5, 0.04, 0.04, 0, -0.12, 0.86);
  if (!hz()) { b.cyl('pot', 0.2, 0.16, 0.2, 8, 0, 0.36, 0.2); for (let i = 0; i < 5; i++) b.ball('cream', 0.08, 0, (i % 3 - 1) * 0.1, 0.5 + (i % 2) * 0.07, 0.16 + (i % 2) * 0.1); }
  else { b.cbox('K', 0.3, 0.2, 0.3, 0, 0.34, 0.2, 0.04); for (let i = 0; i < 3; i++) b.box('R', 0.06, 0.06, 0.02, -0.08 + i * 0.08, 0.34, 0.36); }
  return { group: b.build(mat), muzzle: [0, 0.02, 1.3] };
}
// Hot sauce / incinerator
function w_flame(pal, mat) {
  const b = nb(pal);
  mount(b);
  b.tube('B', 0.2, 0.62, 10, 0, -0.28, 0.3); b.tube('K', 0.21, 0.06, 10, 0, -0.28, 0.14); b.tube('K', 0.21, 0.06, 10, 0, -0.28, 0.46);
  b.cyl(hz() ? 'L' : 'leaf', 0.09, 0.09, 0.12, 8, 0, -0.28, 0.66, H); b.box('W', 0.1, 0.12, 0.03, 0, -0.5, 0.3);
  b.tube('K', 0.08, 0.8, 8, 0, 0, 0.95); rings(b, 'L', 0.1, 0.7, 4, 0.14);
  b.tube('L', 0.18, 0.22, 8, 0, 0, 1.42, 0.09); b.tube('K', 0.14, 0.04, 8, 0, 0, 1.54);
  b.cyl('L', 0.03, 0.03, 0.5, 5, 0.12, -0.12, 0.8, H); b.torus('K', 0.08, 0.02, 0.12, -0.2, 0.56, 0, H, 0, 6);
  b.gball('R', 2.4, 0.06, 0, 0, -0.14, 1.5); b.cyl('K', 0.02, 0.02, 0.16, 4, 0, -0.1, 1.44, 0.6);
  return { group: b.build(mat), muzzle: [0, 0, 1.56] };
}
// Dumpling tosser / grenade launcher
function w_grenade(pal, mat) {
  const b = nb(pal);
  mount(b, 0.34, 0.34, 0.6);
  b.tube('K', 0.17, 0.9, 10, 0, 0.02, 0.9); b.tube('L', 0.19, 0.08, 10, 0, 0.02, 1.34); b.tube('A', 0.2, 0.3, 10, 0, 0.02, 0.6);
  b.cyl('M', 0.26, 0.26, 0.3, 6, 0, -0.06, 0.3, H);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.cyl(hz() ? 'W' : 'bun', 0.07, 0.07, 0.32, 6, Math.cos(a) * 0.17, -0.06 + Math.sin(a) * 0.17, 0.3, H); }
  b.box('B', 0.3, 0.06, 0.3, 0, 0.26, 0.3); b.box('L', 0.04, 0.16, 0.04, 0.12, 0.3, 0.7, 0.4);
  return { group: b.build(mat), muzzle: [0, 0.02, 1.4] };
}
// Rolling pin / HE cannon
function w_cannon(pal, mat) {
  const b = nb(pal);
  mount(b, 0.46, 0.46, 0.8);
  b.cbox('A', 0.5, 0.16, 0.6, 0, 0.26, 0.28, 0.04);
  b.tube(hz() ? 'K' : 'wood', 0.16, 1.3, 10, 0, 0, 1.2);
  b.tube('A', 0.21, 0.4, 10, 0, 0, 0.9); rings(b, hz() ? 'L' : 'woodD', 0.18, 1.2, 3, 0.2, 0.03);
  if (hz()) { b.cbox('L', 0.5, 0.22, 0.24, 0, 0, 1.86, 0.04); b.sym((s) => { b.box('K', 0.2, 0.12, 0.1, s * 0.2, 0, 1.86); b.box('K', 0.06, 0.24, 0.1, s * 0.1, 0, 1.86); }); }
  else { b.tube('woodD', 0.07, 0.26, 6, 0, 0, 1.96); b.ball('woodD', 0.09, 0, 0, 0, 2.08); b.tube('woodD', 0.17, 0.06, 10, 0, 0, 1.84); }
  b.sym((s) => { b.tube('L', 0.05, 0.5, 6, s * 0.2, -0.2, 0.9); b.tube('K', 0.07, 0.2, 6, s * 0.2, -0.2, 0.76); bolts(b, [[s * 0.26, 0.26, 0.1], [s * 0.26, 0.26, 0.46]]); });
  b.cbox('K', 0.3, 0.2, 0.3, 0, -0.32, 0.26, 0.04); b.box('W', 0.31, 0.05, 0.31, 0, -0.32, 0.26);
  return { group: b.build(mat), muzzle: [0, 0, 2.0] };
}
// Butter knife / thermal blade
function w_blade(pal, mat) {
  const b = nb(pal);
  mount(b, 0.28, 0.28, 0.5);
  b.cbox('B', 0.36, 0.14, 0.2, 0, 0, 0.5, 0.04); b.cbox(hz() ? 'K' : 'wood', 0.18, 0.2, 0.36, 0, 0.02, 0.3, 0.05); bolts(b, [[0.1, 0.02, 0.22], [0.1, 0.02, 0.38], [-0.1, 0.02, 0.22], [-0.1, 0.02, 0.38]]);
  b.tbox('L', 0.07, 0.36, 1.8, 1, 0.9, 0, 0.02, 1.38);
  b.tbox('L', 0.07, 0.36, 0.3, 1, 0.2, 0, 0.02, 2.42, H);
  b.gbox('G', 2.4, 0.04, 0.07, 1.8, 0, -0.2, 1.38);
  for (let i = 0; i < 4; i++) b.box('M', 0.075, 0.04, 0.2, 0, 0.12, 0.8 + i * 0.36);
  b.cyl('K', 0.05, 0.05, 0.4, 6, 0, 0.26, 0.5, H); b.gball('G', 2.0, 0.05, 0, 0, 0.26, 0.72);
  if (!hz()) b.cbox('butter', 0.1, 0.14, 0.3, 0, 0.12, 2.1, 0.03);
  return { group: b.build(mat), muzzle: [0, 0, 1.6] };
}
// Skewer / pile bunker
function w_lance(pal, mat) {
  const b = nb(pal);
  mount(b, 0.38, 0.4, 0.9);
  b.cbox('A', 0.42, 0.14, 0.7, 0, 0.26, 0.34, 0.04);
  b.tube('K', 0.2, 0.9, 8, 0, 0, 0.9); rings(b, 'L', 0.22, 0.6, 3, 0.26, 0.035);
  b.tube(hz() ? 'L' : 'pick', 0.06, 1.6, 6, 0, 0, 1.7); b.cone(hz() ? 'L' : 'pick', 0.07, 0.34, 6, 0, 0, 2.66, H);
  if (!hz()) { b.cbox('meat', 0.26, 0.26, 0.24, 0, 0, 1.6, 0.06); b.cbox('leaf', 0.24, 0.24, 0.14, 0, 0, 1.84, 0.05); b.cbox('tomato', 0.26, 0.26, 0.2, 0, 0, 2.06, 0.08); b.cbox('cheese', 0.22, 0.22, 0.16, 0, 0, 2.28, 0.05); }
  else { b.gbox('G', 2.2, 0.03, 0.03, 1.3, 0, 0.08, 1.9); b.gbox('G', 2.2, 0.03, 0.03, 1.3, 0, -0.08, 1.9); }
  b.sym((s) => { b.tube('L', 0.05, 0.7, 6, s * 0.24, -0.16, 0.6); b.tube('K', 0.07, 0.3, 6, s * 0.24, -0.16, 0.4); });
  b.box('W', 0.44, 0.06, 0.2, 0, 0.34, 0.6);
  return { group: b.build(mat), muzzle: [0, 0, 1.8] };
}
// Egg beater / rotary cannon
function w_chain(pal, mat) {
  const group = new THREE.Group();
  const b = nb(pal);
  mount(b, 0.42, 0.42, 0.62);
  b.axle('A', 0.27, 0.32, 12, 0, -0.34, 0.2); b.axle('K', 0.1, 0.36, 8, 0, -0.34, 0.2); b.axle('L', 0.28, 0.04, 12, 0, -0.34, 0.2);
  b.cbox('B', 0.46, 0.1, 0.4, 0, 0.26, 0.25, 0.03);
  for (let i = 0; i < 4; i++) b.box(hz() ? 'W' : 'cream', 0.08, 0.1, 0.06, 0.16, -0.14 + i * 0.01, 0.34 + i * 0.07, 0, 0, 0.3);
  b.tube('M', 0.22, 0.14, 10, 0, 0, 0.6);
  group.add(b.build(mat));
  const sb = nb(pal);
  sb.ao = 0;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    sb.tube('K', 0.05, 1.05, 6, Math.cos(a) * 0.13, Math.sin(a) * 0.13, 0.52);
  }
  sb.tube('L', 0.2, 0.08, 10, 0, 0, 0.3); sb.tube('L', 0.2, 0.06, 10, 0, 0, 0.66); sb.tube('L', 0.2, 0.08, 10, 0, 0, 1.0); sb.tube('K', 0.05, 1.1, 6, 0, 0, 0.5);
  const spin = put(group, sb.build(mat), 0, 0, 0.58);
  return { group, muzzle: [0, 0, 1.7], spin };
}
// Soda jet / beam laser
function w_laser(pal, mat) {
  const b = nb(pal);
  mount(b, 0.3, 0.34, 0.7);
  b.cbox('A', 0.34, 0.12, 0.5, 0, 0.22, 0.3, 0.03);
  b.sym((s) => { b.cbox('A', 0.07, 0.3, 1.0, s * 0.14, 0, 1.0, 0.03); b.box('K', 0.08, 0.06, 0.9, s * 0.14, 0.17, 1.0); for (let i = 0; i < 4; i++) bolts(b, [[s * 0.18, 0, 0.64 + i * 0.24]]); });
  b.gtube('G', 2.6, 0.05, 0.9, 6, 0, 0, 1.0);
  b.gball('G', 3.0, 0.09, 0, 0, 0, 1.52);
  rings(b, 'L', 0.15, 0.72, 3, 0.26, 0.03);
  if (!hz()) { b.cyl('B', 0.14, 0.14, 0.4, 10, 0, -0.34, 0.3, H); b.cyl('L', 0.145, 0.145, 0.04, 10, 0, -0.34, 0.12, H); b.cyl('L', 0.1, 0.1, 0.06, 10, 0, -0.34, 0.52, H); }
  else { b.cyl('K', 0.14, 0.14, 0.4, 8, 0, -0.34, 0.3, H); for (let i = 0; i < 3; i++) b.gtube('G', 1.6, 0.145, 0.03, 8, 0, -0.34, 0.18 + i * 0.12); }
  b.torus('K', 0.1, 0.02, 0.1, -0.2, 0.56, 0, H, 0, 6);
  return { group: b.build(mat), muzzle: [0, 0, 1.58] };
}
// Wasabi arc / arc projector
function w_tesla(pal, mat) {
  const b = nb(pal);
  mount(b, 0.32, 0.34, 0.6);
  b.cyl(hz() ? 'K' : 'leaf', 0.2, 0.24, 0.5, 8, 0, 0, 0.7, H);
  for (let i = 0; i < 4; i++) b.torus('L', 0.24 - i * 0.02, 0.035, 0, 0, 0.56 + i * 0.14, 0, 0, 0, 10);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5; b.cyl('L', 0.025, 0.035, 0.6, 5, Math.cos(a) * 0.16, Math.sin(a) * 0.16, 1.2, H); b.gball('G', 2.8, 0.05, 0, Math.cos(a) * 0.16, Math.sin(a) * 0.16, 1.5); }
  b.gball('G', 3.0, 0.11, 1, 0, 0, 1.18);
  b.cbox('A', 0.36, 0.1, 0.4, 0, 0.24, 0.26, 0.03); b.cbox('K', 0.24, 0.2, 0.3, 0, -0.28, 0.26, 0.04); b.gbox('G', 1.8, 0.25, 0.04, 0.2, 0, -0.28, 0.26);
  return { group: b.build(mat), muzzle: [0, 0, 1.5] };
}
// Sprinkle pod / micro-missiles
function w_micro(pal, mat) {
  const b = nb(pal);
  mount(b, 0.3, 0.3, 0.2);
  b.cbox('A', 0.5, 0.5, 0.9, 0, 0, 0.5, 0.07);
  b.cbox('B', 0.54, 0.12, 0.3, 0, 0.2, 0.3, 0.03); b.box('K', 0.52, 0.04, 0.92, 0, 0, 0.5); b.box('K', 0.04, 0.52, 0.92, 0, 0, 0.5);
  for (const x of [-0.12, 0.12]) for (const y of [-0.12, 0.12]) {
    b.tube('K', 0.09, 0.1, 8, x, y, 0.92);
    if (hz()) b.gtube('R', 1.8, 0.05, 0.04, 6, x, y, 0.96); else b.cone(['icing', 'butter', 'leaf', 'tomato'][(x > 0 ? 1 : 0) + (y > 0 ? 2 : 0)], 0.06, 0.14, 6, x, y, 0.99, H);
  }
  bolts(b, [[0.2, 0.2, 0.96], [-0.2, 0.2, 0.96], [0.2, -0.2, 0.96], [-0.2, -0.2, 0.96]]);
  b.box('L', 0.04, 0.1, 0.5, 0.27, 0, 0.5);
  return { group: b.build(mat), muzzle: [0, 0, 1.02] };
}
// Hot honey / plasma caster
function w_plasma(pal, mat) {
  const b = nb(pal);
  mount(b, 0.34, 0.34, 0.5);
  b.gball('G', 2.4, 0.24, 1, 0, 0, 0.66);
  b.torus('L', 0.28, 0.05, 0, 0, 0.5, 0, 0, 0, 10); b.torus('L', 0.28, 0.05, 0, 0, 0.82, 0, 0, 0, 10);
  for (let i = 0; i < 4; i++) { const a = i * H; b.cbox('A', 0.1, 0.1, 0.5, Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.66, 0.03); bolts(b, [[Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0.66]]); }
  b.tube('A', 0.22, 0.34, 10, 0, 0, 1.06, 0.13); b.tube('K', 0.15, 0.06, 10, 0, 0, 1.24);
  b.cbox('B', 0.38, 0.1, 0.3, 0, 0.22, 0.2, 0.03);
  if (!hz()) { b.cyl('wood', 0.03, 0.03, 0.5, 5, 0.2, 0.34, 0.5, 0.6); b.ball('wood', 0.08, 0, 0.2, 0.52, 0.66, 1, 0.8, 1); }
  b.torus('K', 0.09, 0.02, -0.14, -0.2, 0.4, 0, H, 0, 6);
  return { group: b.build(mat), muzzle: [0, 0, 1.28] };
}
// Espresso shot / railgun
function w_rail(pal, mat) {
  const b = nb(pal);
  mount(b, 0.34, 0.42, 0.9);
  b.cbox('B', 0.38, 0.12, 0.5, 0, 0.26, 0.2, 0.03);
  b.cbox('A', 0.1, 0.12, 2.0, 0, 0.15, 1.6, 0.03); b.cbox('A', 0.1, 0.12, 2.0, 0, -0.15, 1.6, 0.03);
  b.gbox('G', 2.0, 0.03, 0.08, 1.9, 0, 0, 1.6);
  for (let i = 0; i < 4; i++) { b.cbox('L', 0.24, 0.5, 0.1, 0, 0, 0.9 + i * 0.44, 0.04); b.box('K', 0.26, 0.2, 0.06, 0, 0, 0.9 + i * 0.44); bolts(b, [[0.13, 0.2, 0.9 + i * 0.44], [-0.13, 0.2, 0.9 + i * 0.44]], 'K'); }
  b.tube('K', 0.06, 0.5, 6, 0.2, 0.2, 0.4); b.gtube('G', 2.0, 0.04, 0.03, 6, 0.2, 0.2, 0.66);
  b.sym((s) => { b.cyl('K', 0.07, 0.07, 0.6, 6, s * 0.2, -0.16, 0.5, H); b.torus('L', 0.08, 0.02, s * 0.2, -0.16, 0.4, 0, 0, 0, 6); });
  if (!hz()) { b.cyl('cream', 0.14, 0.1, 0.2, 8, 0, 0.44, 0.2); b.cyl('meat', 0.12, 0.12, 0.02, 8, 0, 0.54, 0.2); b.torus('cream', 0.07, 0.02, 0.16, 0.44, 0.2, 0, 0, 0, 6); }
  return { group: b.build(mat), muzzle: [0, 0, 2.62] };
}

// =====================================================================
// BACK UNITS -> { group, ports?: [[x,y,z]...] }
// =====================================================================
function b_none() { return { group: new THREE.Group() }; }
function rack(pal, mat, rows, cols) {
  const b = nb(pal);
  b.cbox('M', 1.4, 0.2, 0.3, 0, 0.5, -0.16, 0.04); bolts(b, [[0.5, 0.5, 0.0], [-0.5, 0.5, 0.0]]);
  const ports = [];
  b.sym((s) => {
    b.cbox('A', 0.56, 0.5 + (rows - 2) * 0.16, 0.9, s * 0.66, 0.92, -0.3, 0.06, -0.45);
    b.cbox('B', 0.6, 0.12, 0.4, s * 0.66, 1.18 + (rows - 2) * 0.06, -0.5, 0.03, -0.45);
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
      const x = (c - (cols - 1) / 2) * (0.44 / cols) * 1.1, y = (r - (rows - 1) / 2) * 0.2;
      if (hz()) b.gbox('R', 1.8, 0.12, 0.12, 0.04, s * 0.66 + x, 1.12 + y * 0.9, 0.1 + y * 0.44, -0.45);
      else b.cone(['icing', 'butter', 'leaf', 'tomato'][(c + r) % 4], 0.06, 0.16, 6, s * 0.66 + x, 1.13 + y * 0.9, 0.12 + y * 0.44, H - 0.45);
    }
    b.cyl('L', 0.035, 0.035, 0.5, 5, s * 0.4, 0.7, -0.5, 0.3);
    ports.push([s * 0.66, 1.2, 0.1]);
  });
  return { group: b.build(mat), ports };
}
const b_missile = (pal, mat) => rack(pal, mat, 2, 2);
const b_swarm = (pal, mat) => rack(pal, mat, 3, 3);
function b_mortar(pal, mat) {
  const b = nb(pal);
  b.cbox('M', 0.7, 0.4, 0.5, 0, 0.36, -0.24, 0.05);
  b.cbox('A', 0.74, 0.14, 0.3, 0, 0.6, -0.24, 0.03);
  b.cyl('K', 0.2, 0.25, 1.4, 10, 0.3, 1.0, -0.42, -0.3);
  b.cyl('L', 0.25, 0.25, 0.12, 10, 0.3, 1.62, -0.62, -0.3); b.cyl('L', 0.26, 0.26, 0.08, 10, 0.3, 0.9, -0.39, -0.3);
  b.cyl('L', 0.04, 0.04, 0.9, 5, 0.3, 0.8, -0.1, 0.5);
  b.cbox('B', 0.3, 0.3, 0.4, -0.3, 0.74, -0.3, 0.04);
  b.box('W', 0.32, 0.06, 0.2, -0.3, 0.82, -0.3);
  for (let i = 0; i < 3; i++) b.ball(hz() ? 'K' : 'meat', 0.1, 0, -0.38 + i * 0.09, 0.96, -0.3 + (i % 2) * 0.1);
  return { group: b.build(mat), ports: [[0.3, 1.7, -0.64]] };
}
function b_repair(pal, mat) {
  const b = nb(pal);
  b.cbox('M', 0.9, 0.2, 0.3, 0, 0.3, -0.16, 0.04);
  b.sym((s) => {
    b.cyl(hz() ? 'L' : 'pot', 0.2, 0.2, 0.8, 10, s * 0.3, 0.72, -0.3);
    b.cyl('A', 0.21, 0.21, 0.2, 10, s * 0.3, 0.72, -0.3);
    b.gbox('G', 1.8, 0.06, 0.2, 0.03, s * 0.3, 0.72, -0.51);
    b.gbox('G', 1.8, 0.2, 0.06, 0.03, s * 0.3, 0.72, -0.51);
    b.cyl('K', 0.06, 0.06, 0.16, 6, s * 0.3, 1.2, -0.3); b.cyl('L', 0.22, 0.2, 0.06, 10, s * 0.3, 1.12, -0.3);
    b.torus('K', 0.14, 0.02, s * 0.3, 1.2, -0.16, 0, H, 0, 6);
    if (!hz()) b.gcyl('broth', 1.3, 0.16, 0.16, 0.03, 8, s * 0.3, 1.16, -0.3);
  });
  return { group: b.build(mat) };
}
function b_boost(pal, mat) {
  const b = nb(pal);
  b.cbox('M', 0.96, 0.5, 0.36, 0, 0.5, -0.2, 0.05);
  b.cbox('A', 1.0, 0.16, 0.3, 0, 0.8, -0.2, 0.04);
  const ports = [];
  b.sym((s) => {
    b.cyl('K', 0.14, 0.27, 0.5, 10, s * 0.3, 0.36, -0.52, 1.1);
    b.gcyl('G', 2.2, 0.1, 0.2, 0.3, 8, s * 0.3, 0.3, -0.62, 1.1);
    b.tbox('B', 0.08, 0.5, 0.5, 1, 0.4, s * 0.52, 0.98, -0.36);
    b.cyl('L', 0.03, 0.03, 0.4, 5, s * 0.14, 0.6, -0.42, 0.4);
    ports.push([s * 0.3, 0.22, -0.8]);
  });
  if (!hz()) { b.cyl('cream', 0.12, 0.09, 0.16, 8, 0, 0.96, -0.2); b.torus('cream', 0.06, 0.02, 0.14, 0.96, -0.2, 0, 0, 0, 6); }
  return { group: b.build(mat), ports };
}
function b_shield(pal, mat) {
  const b = nb(pal);
  b.cbox('M', 0.7, 0.5, 0.3, 0, 0.5, -0.2, 0.05);
  b.torus('L', 0.4, 0.06, 0, 0.9, -0.42, 0, 0, 0, 12); b.torus('K', 0.3, 0.03, 0, 0.9, -0.42, 0, 0, 0, 10);
  b.gball('G', 2.4, 0.16, 1, 0, 0.9, -0.42);
  b.sym((s) => {
    b.cbox('A', 0.1, 0.9, 0.14, s * 0.5, 1.0, -0.36, 0.03, 0, 0, s * -0.25);
    b.gbox('G', 1.6, 0.06, 0.06, 0.06, s * 0.62, 1.46, -0.36);
    bolts(b, [[s * 0.3, 0.6, -0.04]]);
  });
  if (!hz()) { b.ball('L', 0.3, 1, 0, 1.36, -0.42, 1, 0.6, 1); b.ball('woodD', 0.07, 0, 0, 1.56, -0.42); }
  return { group: b.build(mat) };
}
function b_drone(pal, mat) {
  const b = nb(pal);
  b.cbox('M', 0.7, 0.14, 0.6, 0, 0.66, -0.44, 0.03);
  b.cbox('M', 0.3, 0.4, 0.2, 0, 0.5, -0.24, 0.04);
  b.sym((s) => { b.cbox('A', 0.1, 0.16, 0.6, s * 0.36, 0.78, -0.44, 0.03); bolts(b, [[s * 0.36, 0.88, -0.2], [s * 0.36, 0.88, -0.68]]); });
  b.gbox('G', 1.6, 0.3, 0.03, 0.3, 0, 0.74, -0.44);
  b.cyl('L', 0.02, 0.02, 0.5, 4, 0.2, 1.0, -0.7);
  return { group: b.build(mat) };
}
// Dinner gong / EMP pulse emitter
function b_pulse(pal, mat) {
  const b = nb(pal);
  b.cbox('M', 0.8, 0.4, 0.3, 0, 0.44, -0.2, 0.05);
  b.sym((s) => { b.cbox(hz() ? 'A' : 'wood', 0.1, 1.2, 0.12, s * 0.56, 1.0, -0.4, 0.03); bolts(b, [[s * 0.56, 1.5, -0.33]]); });
  b.cbox(hz() ? 'A' : 'wood', 1.3, 0.1, 0.14, 0, 1.6, -0.4, 0.03);
  b.cyl(hz() ? 'L' : 'cheese', 0.44, 0.44, 0.07, 14, 0, 1.06, -0.4, H);
  b.cyl(hz() ? 'K' : 'crust', 0.2, 0.2, 0.09, 10, 0, 1.06, -0.4, H);
  b.gcyl('G', 2.2, 0.1, 0.1, 0.11, 8, 0, 1.06, -0.4, H);
  b.sym((s) => b.cyl('K', 0.015, 0.015, 0.2, 4, s * 0.26, 1.5, -0.4));
  return { group: b.build(mat) };
}
// Second helping / applique armour
function b_armor(pal, mat) {
  const b = nb(pal);
  b.cbox('M', 1.2, 0.2, 0.2, 0, 0.6, -0.12, 0.04);
  for (let i = 0; i < 3; i++) {
    b.cbox('crust', 1.5 - i * 0.14, 0.9 - i * 0.1, 0.16, 0, 0.84 + i * 0.03, -0.26 - i * 0.2, 0.05, 0.12);
    b.box('toast', 1.3 - i * 0.14, 0.7 - i * 0.1, 0.03, 0, 0.84 + i * 0.03, -0.35 - i * 0.2, 0.12);
  }
  bolts(b, [[0.5, 1.1, -0.74], [-0.5, 1.1, -0.74], [0.5, 0.6, -0.8], [-0.5, 0.6, -0.8]], 'L', 0.07);
  if (hz()) b.gbox('G', 1.6, 0.6, 0.05, 0.03, 0, 0.9, -0.78); else b.cbox('butter', 0.3, 0.3, 0.06, 0, 0.94, -0.79, 0.02, 0.12);
  return { group: b.build(mat) };
}

// Cheese grater / scrap scattergun
function w_grater(pal, mat) {
  const b = nb(pal);
  mount(b, 0.4, 0.36, 0.6);
  b.cbox(hz() ? 'K' : 'L', 0.5, 0.34, 1.1, 0, 0.02, 0.9, 0.05);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { b.box('K', 0.07, 0.03, 0.09, -0.14 + j * 0.14, 0.2, 0.5 + i * 0.2); b.sym((s) => b.box('K', 0.03, 0.07, 0.09, s * 0.26, -0.08 + j * 0.1, 0.5 + i * 0.2)); }
  b.cbox('A', 0.56, 0.1, 0.2, 0, 0.02, 1.46, 0.03); b.box('K', 0.4, 0.22, 0.06, 0, 0.02, 1.47);
  b.cbox(hz() ? 'W' : 'cheese', 0.3, 0.3, 0.4, 0, -0.32, 0.4, 0.06); if (!hz()) for (let i = 0; i < 3; i++) b.ball('crust', 0.05, 0, -0.08 + i * 0.08, -0.3, 0.61, 1, 1, 0.4);
  b.box('B', 0.44, 0.06, 0.3, 0, 0.24, 0.24);
  return { group: b.build(mat), muzzle: [0, 0.02, 1.52] };
}
// Soda pop / marksman lance
function w_pop(pal, mat) {
  const b = nb(pal);
  mount(b, 0.26, 0.3, 0.7);
  b.cbox('A', 0.3, 0.12, 0.5, 0, 0.2, 0.3, 0.03);
  b.tube(hz() ? 'K' : 'B', 0.12, 0.8, 10, 0, 0.02, 0.9); b.tube('L', 0.125, 0.06, 10, 0, 0.02, 0.6); b.tube('L', 0.125, 0.06, 10, 0, 0.02, 1.2);
  b.tube('L', 0.06, 0.5, 8, 0, 0.02, 1.54); b.tube('K', 0.08, 0.08, 8, 0, 0.02, 1.76); b.gtube('G', 2.4, 0.04, 0.06, 6, 0, 0.02, 1.78);
  b.gbox('G', 1.8, 0.03, 0.04, 0.6, 0, 0.15, 0.9);
  b.tube('L', 0.04, 0.4, 6, 0, 0.32, 0.36); b.gtube('R', 2.0, 0.03, 0.03, 6, 0, 0.32, 0.57);
  b.cbox('K', 0.14, 0.26, 0.2, 0, -0.26, 0.3, 0.03);
  return { group: b.build(mat), muzzle: [0, 0.02, 1.82] };
}
// Corn dog / rocket launcher
function w_rocket(pal, mat) {
  const b = nb(pal);
  mount(b, 0.34, 0.34, 0.5);
  b.tube('M', 0.2, 1.5, 10, 0, 0.06, 0.6); b.tube('L', 0.22, 0.08, 10, 0, 0.06, 1.3); b.tube('L', 0.22, 0.08, 10, 0, 0.06, -0.1); b.tube('A', 0.215, 0.5, 10, 0, 0.06, 0.5);
  if (hz()) { b.cone('W', 0.15, 0.4, 8, 0, 0.06, 1.5, H); b.gtube('R', 2.0, 0.16, 0.04, 8, 0, 0.06, 1.34); }
  else { b.tube('cake', 0.16, 0.5, 8, 0, 0.06, 1.5); b.ball('cake', 0.16, 1, 0, 0.06, 1.76); b.box('butter', 0.05, 0.04, 0.4, 0, 0.22, 1.52, 0, 0.3, 0); b.box('tomato', 0.05, 0.04, 0.4, 0.06, 0.2, 1.5, 0, -0.3, 0); }
  b.tube(hz() ? 'K' : 'pick', 0.03, 0.4, 5, 0, 0.06, -0.3);
  b.cbox('B', 0.3, 0.1, 0.3, 0, 0.3, 0.4, 0.03); b.box('L', 0.04, 0.2, 0.04, 0.14, 0.4, 0.7);
  b.cone('K', 0.24, 0.2, 8, 0, 0.06, -0.2, -H);
  return { group: b.build(mat), muzzle: [0, 0.06, 1.8] };
}
// Chili breath / dragon thrower
function w_chili(pal, mat) {
  const b = nb(pal);
  mount(b, 0.3, 0.32, 0.6);
  b.tube(hz() ? 'B' : 'tomato', 0.16, 0.9, 8, 0, 0, 0.9, 0.08); b.cone(hz() ? 'B' : 'tomato', 0.08, 0.3, 8, 0, 0, 1.5, H);
  b.cyl(hz() ? 'L' : 'leaf', 0.18, 0.12, 0.14, 6, 0, 0, 0.42, H); b.cyl(hz() ? 'L' : 'leaf', 0.03, 0.04, 0.3, 5, 0, 0.12, 0.3, 0.6);
  rings(b, 'L', 0.17, 0.6, 3, 0.2, 0.025);
  b.sym((s) => { b.tube('K', 0.12, 0.5, 8, s * 0.2, -0.26, 0.3); b.tube('W', 0.125, 0.06, 8, s * 0.2, -0.26, 0.3); b.torus('K', 0.07, 0.02, s * 0.2, -0.14, 0.56, 0, H, 0, 6); });
  b.gball('G', 2.6, 0.06, 0, 0, -0.12, 1.6); b.gball('G', 2.6, 0.06, 0, 0, 0.12, 1.6);
  return { group: b.build(mat), muzzle: [0, 0, 1.66] };
}
// Wedding cake / siege howitzer
function b_arty(pal, mat) {
  const b = nb(pal);
  b.cbox('M', 1.0, 0.4, 0.5, 0, 0.4, -0.26, 0.05);
  if (hz()) { b.cyl('K', 0.3, 0.36, 1.9, 10, 0, 1.2, -0.6, -0.45); b.cyl('L', 0.37, 0.37, 0.16, 10, 0, 2.0, -0.98, -0.45); b.cyl('L', 0.38, 0.38, 0.12, 10, 0, 1.0, -0.5, -0.45); b.sym((s) => b.cyl('L', 0.05, 0.05, 1.0, 5, s * 0.4, 1.0, -0.5, -0.45)); }
  else { for (let i = 0; i < 3; i++) { b.cyl('cream', 0.6 - i * 0.14, 0.6 - i * 0.14, 0.4, 12, 0, 0.8 + i * 0.4, -0.5); b.torus('icing', 0.6 - i * 0.14, 0.05, 0, 1.0 + i * 0.4, -0.5); for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + i; b.ball('cherry', 0.06, 0, Math.cos(a) * (0.6 - i * 0.14), 1.04 + i * 0.4, -0.5 + Math.sin(a) * (0.6 - i * 0.14)); } } b.cyl('pick', 0.03, 0.03, 0.4, 5, 0, 2.2, -0.5); b.gball('butter', 2.0, 0.07, 0, 0, 2.44, -0.5); }
  b.cbox('B', 0.4, 0.3, 0.3, 0.6, 0.7, -0.3, 0.04); b.box('W', 0.42, 0.06, 0.2, 0.6, 0.78, -0.3);
  return { group: b.build(mat), ports: [[0, 2.2, -1.0]] };
}
// Tea service / field fabricator
function b_medic(pal, mat) {
  const b = nb(pal);
  b.cbox('M', 1.0, 0.2, 0.5, 0, 0.46, -0.3, 0.04);
  b.ball(hz() ? 'L' : 'cream', 0.34, 1, 0, 0.9, -0.36, 1, 0.9, 1); b.cyl(hz() ? 'K' : 'icing', 0.2, 0.2, 0.06, 10, 0, 1.2, -0.36); b.ball(hz() ? 'K' : 'icing', 0.07, 0, 0, 1.28, -0.36);
  b.cyl(hz() ? 'L' : 'cream', 0.05, 0.07, 0.4, 6, 0.4, 0.96, -0.36, 0, 0, -0.9); b.torus(hz() ? 'L' : 'cream', 0.16, 0.035, -0.4, 0.9, -0.36, 0, 0, 0, 8);
  b.gbox('G', 1.8, 0.2, 0.06, 0.03, 0, 0.9, -0.03); b.gbox('G', 1.8, 0.06, 0.2, 0.03, 0, 0.9, -0.03);
  b.sym((s) => { b.cyl(hz() ? 'L' : 'cream', 0.13, 0.1, 0.16, 8, s * 0.36, 0.64, -0.06); b.gcyl(hz() ? 'G' : 'broth', 1.4, 0.1, 0.1, 0.03, 8, s * 0.36, 0.72, -0.06); });
  return { group: b.build(mat) };
}
// Ice bucket / cryo heatsink
function b_cool(pal, mat) {
  const b = nb(pal);
  b.cbox('M', 0.9, 0.2, 0.3, 0, 0.4, -0.2, 0.04);
  if (hz()) { for (let i = 0; i < 7; i++) b.cbox('L', 1.2, 0.8, 0.05, 0, 1.0, -0.2 - i * 0.1, 0.02); b.cbox('K', 1.0, 0.6, 0.7, 0, 1.0, -0.5, 0.05); b.sym((s) => b.gbox('G', 1.6, 0.05, 0.6, 0.6, s * 0.52, 1.0, -0.5)); }
  else { b.cyl('L', 0.56, 0.44, 0.8, 12, 0, 0.9, -0.5); b.torus('L', 0.56, 0.04, 0, 1.3, -0.5); for (let i = 0; i < 6; i++) b.cbox('rice', 0.26, 0.26, 0.26, (pr2(i) - 0.5) * 0.6, 1.36 + pr2(i + 3) * 0.1, -0.5 + (pr2(i + 6) - 0.5) * 0.6, 0.04, pr2(i), pr2(i + 1), 0); b.cyl('leaf', 0.1, 0.12, 0.6, 8, 0.1, 1.6, -0.5, 0.2, 0, 0.2); b.gcyl('G', 1.4, 0.5, 0.5, 0.03, 12, 0, 1.0, -0.5); }
  return { group: b.build(mat) };
}
const pr2 = (i) => { const x = Math.sin(i * 12.9898 + 1.3) * 43758.5453; return x - Math.floor(x); };

// Egg launcher / cluster gun
function w_egg(pal, mat) {
  const b = nb(pal);
  mount(b, 0.4, 0.38, 0.6);
  b.tube('K', 0.24, 0.9, 10, 0, 0.02, 0.86); b.tube('L', 0.26, 0.08, 10, 0, 0.02, 1.28); b.tube('A', 0.265, 0.3, 10, 0, 0.02, 0.6);
  b.cbox(hz() ? 'PD' : 'cream', 0.5, 0.16, 0.7, 0, 0.34, 0.4, 0.04);
  for (let i = 0; i < 6; i++) { const x = (i % 2 ? 0.12 : -0.12), z = 0.18 + Math.floor(i / 2) * 0.22; if (hz()) { b.cyl('W', 0.08, 0.08, 0.14, 6, x, 0.46, z); b.gbox('R', 1.8, 0.05, 0.03, 0.05, x, 0.54, z); } else b.ball('bun', 0.1, 0, x, 0.47, z, 1, 1.25, 1); }
  b.sym((s) => { b.tube('L', 0.05, 0.4, 6, s * 0.26, -0.14, 0.7); bolts(b, [[s * 0.26, 0.34, 0.14], [s * 0.26, 0.34, 0.66]]); });
  return { group: b.build(mat), muzzle: [0, 0.02, 1.34] };
}
// Whisk / buzz saw (spins all the time)
function w_whisk(pal, mat) {
  const group = new THREE.Group();
  const b = nb(pal);
  mount(b, 0.28, 0.28, 0.5);
  b.cbox(hz() ? 'K' : 'wood', 0.2, 0.2, 0.5, 0, 0, 0.5, 0.05); b.tube('L', 0.12, 0.1, 8, 0, 0, 0.78); b.cbox('B', 0.34, 0.12, 0.2, 0, 0, 0.3, 0.03);
  if (hz()) { b.cbox('M', 0.12, 0.3, 0.8, 0, 0.14, 1.1, 0.03); b.gbox('G', 1.8, 0.13, 0.04, 0.5, 0, 0.3, 1.1); }
  group.add(b.build(mat));
  const holder = new THREE.Object3D();
  holder.position.set(0, 0, hz() ? 1.5 : 0.84);
  if (hz()) holder.rotation.y = H;
  group.add(holder);
  const sb = nb(pal);
  sb.ao = 0;
  if (hz()) {
    sb.cyl('L', 0.52, 0.52, 0.04, 16, 0, 0, 0, H); sb.cyl('K', 0.14, 0.14, 0.1, 8, 0, 0, 0, H);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; sb.box('L', 0.14, 0.14, 0.04, Math.cos(a) * 0.54, Math.sin(a) * 0.54, 0, 0, 0, a + 0.6); }
    sb.gcyl('G', 1.6, 0.3, 0.3, 0.05, 12, 0, 0, 0, H);
  } else {
    for (const a of [0, 0.78, 1.57, 2.36]) { sb.torus('L', 0.26, 0.018, Math.sin(a) * 0.0, 0, 0.3, 0, H, 0, 12); }
    sb.torus('L', 0.26, 0.018, 0, 0, 0.3, H, 0, 0, 12); sb.torus('L', 0.2, 0.018, 0, 0, 0.3, H, 0, 0.78, 12); sb.torus('L', 0.2, 0.018, 0, 0, 0.3, 0, H, 0.78, 12);
    sb.tube('L', 0.03, 0.2, 5, 0, 0, 0.04); sb.ball('cream', 0.08, 0, 0, 0, 0.5);
  }
  const spin = sb.build(mat);
  holder.add(spin);
  return { group, muzzle: [0, 0, 1.4], spin, idleSpin: hz() ? 26 : 14 };
}
// Honey dipper / fusion lance
function w_honey(pal, mat) {
  const b = nb(pal);
  mount(b, 0.3, 0.32, 0.7);
  b.cbox('A', 0.34, 0.12, 0.5, 0, 0.22, 0.3, 0.03);
  b.tube(hz() ? 'K' : 'wood', 0.07, 1.5, 8, 0, 0, 1.2);
  for (let i = 0; i < 5; i++) { b.tube(hz() ? 'L' : 'woodD', 0.2 - Math.abs(i - 2) * 0.03, 0.07, 10, 0, 0, 1.56 + i * 0.1); if (hz()) b.gtube('G', 2.2, 0.12, 0.03, 8, 0, 0, 1.61 + i * 0.1); }
  if (!hz()) { b.gball('butter', 1.5, 0.12, 1, 0, -0.16, 1.76, 1, 1.6, 1); b.box('butter', 0.05, 0.3, 0.05, 0, -0.3, 1.6); }
  b.gball('G', 3.0, 0.08, 0, 0, 0, 2.06);
  b.sym((s) => { b.tube('L', 0.04, 0.6, 6, s * 0.18, -0.14, 0.7); });
  b.cyl(hz() ? 'K' : 'butter', 0.16, 0.14, 0.34, 8, 0, -0.34, 0.3); b.cyl('L', 0.17, 0.17, 0.05, 8, 0, -0.16, 0.3);
  return { group: b.build(mat), muzzle: [0, 0, 2.1] };
}
// Pea shooter / marksman rifle
function w_pea(pal, mat) {
  const b = nb(pal);
  mount(b, 0.24, 0.3, 0.8);
  b.cbox('A', 0.28, 0.12, 0.7, 0, 0.2, 0.36, 0.03);
  b.tube('K', 0.05, 1.3, 8, 0, 0.03, 1.4); b.tube('L', 0.08, 0.2, 8, 0, 0.03, 2.0); b.tube('M', 0.09, 0.4, 8, 0, 0.03, 0.9);
  b.tube('L', 0.06, 0.6, 8, 0, 0.36, 0.44); b.gtube('G', 2.4, 0.045, 0.03, 8, 0, 0.36, 0.75); b.box('K', 0.05, 0.12, 0.05, 0, 0.28, 0.3); b.box('K', 0.05, 0.12, 0.05, 0, 0.28, 0.6);
  if (hz()) { b.cbox('K', 0.14, 0.34, 0.24, 0, -0.3, 0.4, 0.03); b.box('W', 0.15, 0.05, 0.25, 0, -0.38, 0.4); }
  else { b.ball('leaf', 0.16, 1, 0, -0.26, 0.4, 0.8, 0.9, 2.2); for (let i = 0; i < 3; i++) b.ball('lettuce', 0.09, 0, 0, -0.2, 0.2 + i * 0.2); }
  b.box('L', 0.02, 0.2, 0.02, 0.1, -0.2, 1.3, 0, 0, 0.4); b.box('L', 0.02, 0.2, 0.02, -0.1, -0.2, 1.3, 0, 0, -0.4);
  return { group: b.build(mat), muzzle: [0, 0.03, 2.1] };
}
// Confetti cannon / flechette hive
function w_hive(pal, mat) {
  const b = nb(pal);
  mount(b, 0.3, 0.3, 0.3);
  b.cyl('A', 0.42, 0.36, 0.8, 8, 0, 0, 0.6, H); b.cyl('B', 0.44, 0.44, 0.1, 8, 0, 0, 0.3, H); b.cyl('K', 0.44, 0.44, 0.06, 8, 0, 0, 0.98, H);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, r = i % 2 ? 0.28 : 0.14; if (hz()) b.gtube('R', 1.8, 0.05, 0.04, 6, Math.cos(a) * r, Math.sin(a) * r, 1.01); else b.cone(['icing', 'butter', 'leaf', 'tomato', 'cream'][i % 5], 0.05, 0.14, 5, Math.cos(a) * r, Math.sin(a) * r, 1.04, H); }
  if (!hz()) for (let i = 0; i < 6; i++) b.box(['icing', 'butter', 'leaf'][i % 3], 0.5, 0.05, 0.06, 0, 0, 0.36 + i * 0.1, 0, 0, i * 0.5);
  b.sym((s) => bolts(b, [[s * 0.4, 0, 0.5], [s * 0.4, 0, 0.8]]));
  return { group: b.build(mat), muzzle: [0, 0, 1.06] };
}
// Pressure valve / vent burst
function b_ventburst(pal, mat) {
  const b = nb(pal);
  b.cbox('M', 0.9, 0.3, 0.4, 0, 0.44, -0.24, 0.05);
  b.cyl(hz() ? 'K' : 'pot', 0.4, 0.4, 0.9, 12, 0, 1.0, -0.46); b.ball(hz() ? 'K' : 'pot', 0.4, 1, 0, 1.46, -0.46, 1, 0.5, 1);
  b.torus('L', 0.41, 0.04, 0, 0.8, -0.46); b.torus('L', 0.41, 0.04, 0, 1.2, -0.46);
  b.torus('R', 0.24, 0.035, 0, 1.0, -0.9, 0, 0, 0, 10); b.box('R', 0.46, 0.04, 0.04, 0, 1.0, -0.9); b.box('R', 0.04, 0.46, 0.04, 0, 1.0, -0.9); b.cyl('K', 0.05, 0.05, 0.2, 6, 0, 1.0, -0.8, H);
  b.sym((s) => { b.cyl('L', 0.08, 0.1, 0.5, 6, s * 0.36, 1.6, -0.46, 0, 0, s * -0.3); b.gcyl('G', 2.0, 0.07, 0.07, 0.05, 6, s * 0.44, 1.84, -0.46, 0, 0, s * -0.3); });
  b.cyl('L', 0.12, 0.12, 0.04, 8, 0.3, 1.2, -0.06, H); b.box('R', 0.02, 0.1, 0.02, 0.3, 1.23, -0.03);
  return { group: b.build(mat) };
}
// Double espresso / overcharger
function b_over(pal, mat) {
  const b = nb(pal);
  b.cbox('M', 1.0, 0.3, 0.4, 0, 0.44, -0.22, 0.05);
  b.sym((s) => {
    if (hz()) { b.cyl('K', 0.2, 0.2, 0.9, 8, s * 0.3, 1.0, -0.4); for (let i = 0; i < 4; i++) { b.torus('L', 0.22, 0.03, s * 0.3, 0.7 + i * 0.2, -0.4); b.gcyl('G', 1.8, 0.21, 0.21, 0.04, 8, s * 0.3, 0.8 + i * 0.2, -0.4); } b.gball('G', 2.6, 0.1, 0, s * 0.3, 1.52, -0.4); }
    else { b.cyl('cream', 0.26, 0.18, 0.4, 10, s * 0.3, 0.8, -0.4); b.gcyl('meat', 1.0, 0.22, 0.22, 0.04, 10, s * 0.3, 1.0, -0.4); b.torus('cream', 0.1, 0.03, s * 0.56, 0.8, -0.4, 0, 0, 0, 6); b.cyl('cream', 0.34, 0.3, 0.05, 10, s * 0.3, 0.58, -0.4); }
  });
  if (!hz()) { b.cbox('L', 0.5, 0.5, 0.4, 0, 1.3, -0.4, 0.06); b.cyl('K', 0.06, 0.06, 0.3, 6, 0, 1.0, -0.3); b.gbox('R', 1.8, 0.08, 0.08, 0.03, 0.14, 1.4, -0.19); }
  return { group: b.build(mat) };
}
// Bread crumbs / mine layer
function b_mines(pal, mat) {
  const b = nb(pal);
  b.cbox('M', 0.9, 0.3, 0.4, 0, 0.44, -0.24, 0.05);
  b.cbox(hz() ? 'A' : 'wood', 0.9, 0.7, 0.6, 0, 0.9, -0.5, 0.06);
  if (!hz()) { for (let i = 0; i < 5; i++) b.box('woodD', 0.92, 0.04, 0.62, 0, 0.64 + i * 0.13, -0.5); b.torus('woodD', 0.3, 0.03, 0, 1.4, -0.5, 0, 0, 0, 8); }
  const ports = [];
  for (let i = 0; i < 3; i++) { const x = -0.26 + i * 0.26; if (hz()) { b.cyl('K', 0.14, 0.14, 0.1, 8, x, 1.3, -0.5); b.gbox('R', 2.0, 0.06, 0.04, 0.06, x, 1.37, -0.5); } else b.ball('bun', 0.14, 0, x, 1.32, -0.5 + (i % 2) * 0.1, 1, 0.8, 1); }
  b.cyl('K', 0.16, 0.2, 0.3, 8, 0, 0.6, -0.86, -H * 0.6); ports.push([0, 0.5, -1.0]);
  return { group: b.build(mat), ports };
}

// Hostile roller: a meatball in sauce (cozy) / spiked breacher mine (war layer).
export function buildRoller(pal, mat) {
  const group = new THREE.Group();
  const b = nb(pal);
  if (hz()) {
    b.ball('A', 0.62, 1); b.torus('B', 0.64, 0.08, 0, 0, 0, 0, H, 0, 12); b.torus('M', 0.64, 0.05, 0, 0, 0, 0, 0, 0, 12);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.cone('M', 0.1, 0.34, 4, 0, Math.cos(a) * 0.74, Math.sin(a) * 0.74, a, 0, 0); b.cone('M', 0.08, 0.26, 4, (i % 2 ? 0.4 : -0.4), Math.cos(a + 0.4) * 0.6, Math.sin(a + 0.4) * 0.6, a + 0.4, 0, (i % 2 ? -0.6 : 0.6)); }
    b.gball('G', 2.8, 0.2, 0, 0.5, 0, 0); b.gball('G', 2.8, 0.2, 0, -0.5, 0, 0); b.gbox('G', 1.6, 0.06, 0.06, 1.3, 0, 0, 0);
  } else {
    b.ball('meat', 0.62, 1);
    for (let i = 0; i < 8; i++) b.ball(i % 2 ? 'tomato' : 'crust', 0.2, 0, (pr2(i) - 0.5), (pr2(i + 3) - 0.5), (pr2(i + 6) - 0.5), 1, 0.5, 1);
    b.torus('noodle', 0.64, 0.06, 0.2, 0, 0, 0, H, 0.3, 12); b.torus('noodle', 0.64, 0.06, -0.2, 0, 0, 0.3, H, 0, 12);
    b.sym((s) => { b.ball('eyeW', 0.14, 0, s * 0.52, 0.16, 0.1); b.ball('eye', 0.08, 0, s * 0.62, 0.16, 0.12); b.box('eye', 0.2, 0.05, 0.05, s * 0.56, 0.32, 0.12, 0, 0, s * 0.5); });
    b.ball('leaf', 0.12, 0, 0, 0.62, 0, 1.6, 0.4, 1);
  }
  const ball = b.build(mat);
  ball.position.y = 0.72;
  group.add(ball);
  return { group, ball };
}
// Hostile turret: a salt shaker (cozy) / sentry gun (war layer).
export function buildTurret(pal, mat) {
  const group = new THREE.Group();
  const b = nb(pal);
  b.cyl('M', 0.9, 1.1, 0.5, 10, 0, 0.25, 0); b.cyl('K', 0.5, 0.6, 0.7, 10, 0, 0.85, 0); b.torus('L', 0.9, 0.05, 0, 0.5, 0);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.78; b.cbox('M', 0.3, 0.2, 0.9, Math.cos(a) * 0.9, 0.1, Math.sin(a) * 0.9, 0.04, 0, -a + H, 0); bolts(b, [[Math.cos(a) * 1.2, 0.22, Math.sin(a) * 1.2]], 'L', 0.08); }
  if (!hz()) for (let i = 0; i < 8; i++) b.box(i % 2 ? 'B' : 'cream', 0.24, 0.24, 0.04, Math.cos((i / 8) * TAU) * 1.0, 0.3, Math.sin((i / 8) * TAU) * 1.0, 0, -(i / 8) * TAU + H, 0);
  group.add(b.build(mat));
  const h = nb(pal);
  if (hz()) {
    h.cbox('A', 1.1, 0.6, 1.2, 0, 0.3, 0, 0.12); h.cbox('B', 0.5, 0.14, 0.9, 0, 0.66, -0.05, 0.04);
    h.sym((s) => { h.tube('K', 0.09, 1.0, 6, s * 0.3, 0.3, 0.9); h.tube('L', 0.11, 0.1, 6, s * 0.3, 0.3, 1.36); h.cbox('M', 0.2, 0.4, 0.6, s * 0.62, 0.3, -0.1, 0.04); bolts(h, [[s * 0.56, 0.5, 0.5], [s * 0.56, 0.1, 0.5]]); });
    h.gbox('G', 2.6, 0.3, 0.12, 0.06, 0, 0.36, 0.61); h.cyl('L', 0.02, 0.02, 0.6, 4, -0.4, 0.9, -0.4);
  } else {
    h.cyl('cream', 0.5, 0.6, 1.0, 12, 0, 0.5, 0); h.cyl('L', 0.52, 0.52, 0.24, 12, 0, 1.1, 0); h.ball('L', 0.5, 1, 0, 1.2, 0, 1, 0.5, 1);
    for (let i = 0; i < 5; i++) h.box('K', 0.06, 0.03, 0.06, Math.cos(i * 1.26) * 0.24, 1.44, Math.sin(i * 1.26) * 0.24);
    h.sym((s) => { h.tube('K', 0.08, 0.7, 6, s * 0.24, 0.5, 0.8); h.box('eye', 0.1, 0.14, 0.04, s * 0.18, 0.8, 0.56); });
    h.box('cheek', 0.2, 0.04, 0.04, 0, 0.66, 0.59); h.box('A', 0.8, 0.14, 0.05, 0, 0.3, 0.6);
  }
  const head = h.build(mat);
  head.position.y = 1.2;
  group.add(head);
  return { group, head };
}

// Small autonomous drone (wingman + enemy drones share the silhouette).
export function buildDrone(pal, mat) {
  const group = new THREE.Group();
  const b = nb(pal);
  if (!hz()) { b.ball('B', 0.2, 0, 0.2, 0.08, -0.3); b.ball('B', 0.2, 0, -0.2, 0.08, -0.3); b.sym((s) => { b.box('eyeW', 0.14, 0.14, 0.04, s * 0.16, 0.1, 0.3); b.box('eye', 0.07, 0.08, 0.05, s * 0.16, 0.09, 0.31); b.tbox('cream', 0.5, 0.03, 0.3, 0.6, 0.6, s * 0.5, 0.2, -0.05, 0, 0, s * 0.3); }); }
  else { b.cbox('M', 0.5, 0.14, 0.5, 0, 0.14, -0.1, 0.04); b.sym((s) => { b.cone('M', 0.05, 0.3, 4, s * 0.2, -0.24, 0.2, Math.PI); b.gbox('R', 2.0, 0.05, 0.05, 0.05, s * 0.44, 0.2, -0.2); }); }
  b.ball('A', 0.36, 1, 0, 0, 0, 1, 0.7, 1.15);
  b.cbox('M', 0.9, 0.08, 0.2, 0, 0.08, -0.05, 0.02);
  b.gball('G', 2.6, 0.13, 0, 0, -0.02, 0.36);
  b.torus('K', 0.16, 0.03, 0, -0.02, 0.34, 0, 0, 0, 8);
  b.tube('K', 0.05, 0.4, 6, 0, -0.2, 0.3);
  b.sym((s) => { b.cyl('K', 0.06, 0.06, 0.14, 6, s * 0.45, 0.14, -0.05); b.box('B', 0.04, 0.2, 0.3, s * 0.3, -0.06, -0.1); });
  b.tbox('B', 0.08, 0.3, 0.3, 1, 0.4, 0, 0.3, -0.3);
  group.add(b.build(mat));
  const rotors = [1, -1].map((s) => {
    const r = nb(pal);
    r.ao = 0;
    r.box('L', 0.6, 0.03, 0.08).box('L', 0.08, 0.03, 0.6);
    return put(group, r.build(mat), s * 0.45, 0.24, -0.05);
  });
  return { group, rotors, muzzle: [0, -0.2, 0.52] };
}

export const BUILDERS = {
  ...ANIMAL,
  w_auto, w_needle, w_burst, w_flak, w_flame, w_grenade, w_cannon, w_blade, w_lance, w_chain, w_laser, w_tesla, w_micro, w_plasma, w_rail,
  w_grater, w_pop, w_rocket, w_chili, w_egg, w_whisk, w_honey, w_pea, w_hive,
  b_none, b_missile, b_swarm, b_mortar, b_repair, b_boost, b_shield, b_drone, b_pulse, b_armor, b_arty, b_medic, b_cool,
  b_ventburst, b_over, b_mines,
};
