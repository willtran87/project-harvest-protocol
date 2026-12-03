// @ts-check
import { SPECIES_BUILDERS } from './species-build.js';
import { NEW_WEAPON_BUILDERS } from './weapons-new.js';
import { EXOTIC_WEAPON_BUILDERS } from './weapons-exotic.js';
import { NEW_BACK_BUILDERS } from './backs-new.js';
import { EXOTIC_HEAD_BUILDERS } from './heads-exotic.js';
import { WMOD_BUILDERS } from './wmods-build.js';
import { report } from '../core/report.js';
import { layerWeapon } from './detail.js';
import { fitLegPart } from './legs-polish.js';
import { PARTS } from './parts.js';
import { smallWar } from './warsurf.js';
// Weapon, back-unit and drone models. Chassis parts (legs, cores, heads, arms) live in animal.js.
// Forward is +Z, up is +Y. Food colour keys (wood, crust, pot, ...) resolve to plate in the war layer.
import * as THREE from 'three';
import { Builder, setSymOne } from '../gfx/build.js';
import { ANIMAL } from './animal.js';
import { Theme } from '../core/theme.js';

const H = Math.PI / 2, TAU = Math.PI * 2;
const hz = () => Theme.idx === 1;
const nb = (pal) => new Builder(pal);
const put = (parent, built, x = 0, y = 0, z = 0) => { built.position.set(x, y, z); parent.add(built); return built; };
const bolts = (b, pts, key = 'L', s = 0.05) => { for (const [x, y, z] of pts) b.box(key, s, s, s, x, y, z); };
const rings = (b, key, r, z0, n, dz, tube = 0.025) => { for (let i = 0; i < n; i++) b.torus(key, r, tube, 0, 0, z0 + i * dz, 0, 0, 0, 8); };
// Wrist mount shared by every weapon.
const mount = (b, w = 0.26, h = 0.3, len = 0.7) => b.cbox('M', w, h, len, 0, 0, len / 2 - 0.05, 0.05).box('K', w + 0.04, h * 0.5, 0.12, 0, 0, 0.02).cbox('K', w * 0.42, 0.05, len * 0.7, 0, h / 2 + 0.02, len * 0.46, 0.01).box('L', 0.05, 0.1, 0.05, 0, h / 2 + 0.08, len - 0.14).box('L', 0.12, 0.07, 0.04, 0, h / 2 + 0.07, 0.12).gbox('G', 2.2, 0.04, 0.04, 0.03, 0, h / 2 + 0.08, 0.15).cyl('K', 0.025, 0.025, len * 0.5, 5, -w / 2 - 0.03, -h * 0.3, len * 0.3, H).sym((s) => bolts(b, [[s * (w / 2 + 0.01), h * 0.2, 0.2], [s * (w / 2 + 0.01), h * 0.2, len - 0.2]]));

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
// Wingmate beacon / "Extra Hands": a call box on a short mast with a bell (market) or a lit beacon (war). It had no model,
// so its shop picture was a broken image and nothing showed on the frame.
function b_wing(pal, mat) {
  const b = nb(pal), war = hz();
  b.cbox('M', 0.5, 0.42, 0.34, 0, 0.6, -0.38, 0.05);
  b.cbox(war ? 'A' : 'cream', 0.36, 0.2, 0.04, 0, 0.64, -0.2, 0.02);
  b.cyl('L', 0.03, 0.035, 0.62, 6, 0.14, 1.1, -0.42);
  if (war) { b.gball('G', 2.2, 0.09, 1, 0.14, 1.46, -0.42); b.cyl('M', 0.12, 0.12, 0.04, 8, 0.14, 1.38, -0.42); b.sym((s) => bolts(b, [[s * 0.2, 0.78, -0.2]])); }
  else { b.cone('butter', 0.15, 0.2, 8, 0.14, 1.42, -0.42); b.ball('pot', 0.045, 0, 0.14, 1.3, -0.42); b.torus('L', 0.06, 0.015, 0.14, 1.55, -0.42, 0, 0, 0, 8); }
  b.gbox('G', 1.4, 0.2, 0.05, 0.02, 0, 0.66, -0.175);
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
    sb.gcyl('A', 1.7, 0.32, 0.32, 0.05, 12, 0, 0, 0, H);
  } else {
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI; sb.torus('L', 0.26, 0.022, 0, 0, 0.3, H, 0, a, 12); }
    sb.torus('L', 0.2, 0.02, 0, 0, 0.32, 0, H, 0.4, 12); sb.torus('L', 0.2, 0.02, 0, 0, 0.32, 0, H, 1.97, 12);
    sb.tube('L', 0.035, 0.22, 5, 0, 0, 0.05); sb.ball('butter', 0.11, 0, 0, 0, 0.46);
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
    // layered casing: plate seams, bolted hub caps, hazard studs, and a hot tip on every main horn
    b.sym((s) => { b.torus('K', 0.6, 0.025, s * 0.2, 0, 0, 0, H, 0, 12); b.cyl('M', 0.28, 0.32, 0.1, 8, s * 0.56, 0, 0, 0, 0, H); b.torus('L', 0.3, 0.02, s * 0.6, 0, 0, 0, H, 0, 8); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.ball('L', 0.035, 0, s * 0.62, Math.cos(a) * 0.22, Math.sin(a) * 0.22); } });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.gball('R', 2.2, 0.04, 0, 0, Math.cos(a) * 0.92, Math.sin(a) * 0.92); b.ball('B', 0.05, 0, i % 2 ? 0.12 : -0.12, Math.cos(a + 0.39) * 0.63, Math.sin(a + 0.39) * 0.63); }
  } else {
    b.ball('meat', 0.62, 1);
    for (let i = 0; i < 8; i++) b.ball(i % 2 ? 'tomato' : 'crust', 0.2, 0, (pr2(i) - 0.5), (pr2(i + 3) - 0.5), (pr2(i + 6) - 0.5), 1, 0.5, 1);
    b.torus('noodle', 0.64, 0.06, 0.2, 0, 0, 0, H, 0.3, 12); b.torus('noodle', 0.64, 0.06, -0.2, 0, 0, 0.3, H, 0, 12);
    b.sym((s) => { b.ball('eyeW', 0.14, 0, s * 0.52, 0.16, 0.1); b.ball('eye', 0.08, 0, s * 0.62, 0.16, 0.12); b.box('eye', 0.2, 0.05, 0.05, s * 0.56, 0.32, 0.12, 0, 0, s * 0.5); });
    b.ball('leaf', 0.12, 0, 0, 0.62, 0, 1.6, 0.4, 1);
    // seasoning, a third noodle, rosy cheeks, and a cocktail stick with a paper flag through the middle
    for (let i = 0; i < 16; i++) { const u = pr2(i + 20) * 1.5 - 0.75, a = pr2(i + 40) * TAU, q = Math.sqrt(1 - u * u) * 0.62; b.ball(i % 3 ? 'cream' : 'leaf', 0.035, 0, u * 0.62, Math.cos(a) * q, Math.sin(a) * q, 1.3, 1.3, 1.3); }
    b.torus('noodle', 0.65, 0.045, 0, 0, 0, 0.6, 0.3, 0, 12);
    b.sym((s) => { b.ball('cheek', 0.09, 0, s * 0.56, 0.02, 0.26, 0.5, 0.7, 1); });
    b.ball('eye', 0.09, 0, 0.6, -0.06, 0.12, 0.4, 0.5, 1); b.ball('eye', 0.09, 0, -0.6, -0.06, 0.12, 0.4, 0.5, 1);
  }
  smallWar(b, mat, 'roller');
  const ball = b.build(mat);
  ball.position.y = 0.72;
  group.add(ball);
  // the part that does not roll: a gyro ring with running lights (war) / the plate and noodle nest it rides on (market)
  const r = nb(pal);
  if (hz()) {
    r.torus('K', 0.88, 0.035, 0, 0.72, 0, H, 0, 0, 14); r.torus('M', 0.88, 0.02, 0, 0.78, 0, H, 0, 0, 14);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; r.cbox('M', 0.16, 0.14, 0.12, Math.cos(a) * 0.88, 0.72, Math.sin(a) * 0.88, 0.02, 0, -a, 0); r.gball(i ? 'R' : 'G', 2.4, 0.045, 0, Math.cos(a) * 0.97, 0.72, Math.sin(a) * 0.97); r.cyl('K', 0.02, 0.02, 0.5, 4, Math.cos(a) * 0.82, 0.48, Math.sin(a) * 0.82, 0, 0, 0); r.ball('K', 0.07, 0, Math.cos(a) * 0.82, 0.2, Math.sin(a) * 0.82, 1, 0.5, 1); }
  } else {
    r.cyl('cream', 0.86, 0.7, 0.06, 14, 0, 0.05, 0); r.torus('B', 0.84, 0.03, 0, 0.09, 0, H, 0, 0, 14); r.cyl('tomato', 0.6, 0.6, 0.03, 12, 0, 0.09, 0);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; r.torus('noodle', 0.2, 0.035, Math.cos(a) * 0.46, 0.13, Math.sin(a) * 0.46, H + 0.3, a, 0, 8); }
    r.ball('leaf', 0.07, 0, 0.5, 0.14, 0.3, 1.6, 0.3, 1); r.ball('leaf', 0.06, 0, -0.44, 0.14, -0.4, 1, 0.3, 1.6);
  }
  const ring = r.build(mat);
  group.add(ring);
  return { group, ball, ring };
}
// Hostile turret: a salt shaker (cozy) / sentry gun (war layer).
export function buildTurret(pal, mat) {
  const group = new THREE.Group();
  const b = nb(pal);
  b.cyl('M', 0.9, 1.1, 0.5, 10, 0, 0.25, 0); b.cyl('K', 0.5, 0.6, 0.7, 10, 0, 0.85, 0); b.torus('L', 0.9, 0.05, 0, 0.5, 0);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.78; b.cbox('M', 0.3, 0.2, 0.9, Math.cos(a) * 0.9, 0.1, Math.sin(a) * 0.9, 0.04, 0, -a + H, 0); bolts(b, [[Math.cos(a) * 1.2, 0.22, Math.sin(a) * 1.2]], 'L', 0.08); }
  if (!hz()) for (let i = 0; i < 8; i++) b.box(i % 2 ? 'B' : 'cream', 0.24, 0.24, 0.04, Math.cos((i / 8) * TAU) * 1.0, 0.3, Math.sin((i / 8) * TAU) * 1.0, 0, -(i / 8) * TAU + H, 0);
  if (hz()) { // emplacement: sandbags, an ammunition crate with its belt, hazard marks on the traverse ring, a cable run
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + 0.2; if (i === 2) continue; b.ball(i % 2 ? 'M' : 'L', 0.3, 1, Math.cos(a) * 1.42, 0.16, Math.sin(a) * 1.42, 1.2, 0.55, 0.85); b.box('K', 0.02, 0.1, 0.3, Math.cos(a) * 1.42, 0.2, Math.sin(a) * 1.42, 0, -a, 0); }
    b.cbox('A', 0.5, 0.4, 0.36, -1.3, 0.2, -0.5, 0.03, 0, 0.5, 0); b.box('B', 0.52, 0.06, 0.38, -1.3, 0.3, -0.5, 0, 0.5, 0); b.box('K', 0.2, 0.04, 0.38, -1.3, 0.41, -0.5, 0, 0.5, 0);
    for (let i = 0; i < 5; i++) b.box(i % 2 ? 'L' : 'B', 0.1, 0.05, 0.12, -1.1 + i * 0.14, 0.44 + i * 0.13, -0.44 + i * 0.06, 0, 0.5, 0.7);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; b.box(i % 2 ? 'B' : 'K', 0.2, 0.08, 0.03, Math.cos(a) * 0.93, 0.44, Math.sin(a) * 0.93, 0, -a + H, 0); }
    b.torus('K', 0.26, 0.035, 0.9, 0.06, 0.7, H, 0, 0, 8); b.gball('R', 2.2, 0.05, 0, 0.62, 1.0, 0.0);
  } else { // set out on the table: a lace edge, spilled salt, a lemon wedge and a folded napkin
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; b.ball('cream', 0.12, 0, Math.cos(a) * 1.16, 0.03, Math.sin(a) * 1.16, 1, 0.25, 1); }
    for (let i = 0; i < 14; i++) b.ball('cream', 0.03, 0, 1.0 + pr2(i) * 0.5, 0.03, 0.5 + pr2(i + 9) * 0.5);
    b.ball(0xffe066, 0.2, 0, -1.25, 0.1, 0.5, 1.5, 0.6, 0.8); b.ball(0xfff6c0, 0.14, 0, -1.25, 0.15, 0.5, 1.5, 0.45, 0.8);
    b.tbox('B', 0.5, 0.26, 0.36, 0.1, 1, -0.4, 0.13, -1.3, 0, 0.4, 0); b.torus('L', 0.62, 0.03, 0, 1.18, 0);
  }
  smallWar(b, mat, 'turret');
  group.add(b.build(mat));
  const h = nb(pal);
  if (hz()) {
    h.cbox('A', 1.1, 0.6, 1.2, 0, 0.3, 0, 0.12); h.cbox('B', 0.5, 0.14, 0.9, 0, 0.66, -0.05, 0.04);
    h.sym((s) => { h.tube('K', 0.09, 1.0, 6, s * 0.3, 0.3, 0.9); h.tube('L', 0.11, 0.1, 6, s * 0.3, 0.3, 1.36); h.cbox('M', 0.2, 0.4, 0.6, s * 0.62, 0.3, -0.1, 0.04); bolts(h, [[s * 0.56, 0.5, 0.5], [s * 0.56, 0.1, 0.5]]); });
    h.gbox('G', 2.6, 0.3, 0.12, 0.06, 0, 0.36, 0.61);
    // sight hood, barrel shrouds with cooling slots, muzzle brakes, a drum magazine, rivets and a hatch
    h.cbox('K', 0.44, 0.06, 0.2, 0, 0.47, 0.6, 0.02); h.sym((s) => { h.box('K', 0.04, 0.2, 0.16, s * 0.2, 0.36, 0.62); h.tube('M', 0.12, 0.4, 6, s * 0.3, 0.3, 0.82); for (let i = 0; i < 3; i++) h.box('K', 0.26, 0.03, 0.05, s * 0.3, 0.3, 0.7 + i * 0.1); h.tube('K', 0.13, 0.06, 6, s * 0.3, 0.3, 1.42); for (let i = 0; i < 3; i++) h.box('K', 0.03, 0.22, 0.1, s * 0.73, 0.3, -0.3 + i * 0.16); for (let i = 0; i < 4; i++) h.ball('L', 0.03, 0, s * 0.46, 0.61, -0.44 + i * 0.3); });
    h.cyl('K', 0.3, 0.3, 0.7, 10, 0, 0.3, -0.72, 0, 0, H); h.torus('L', 0.3, 0.025, 0.2, 0.3, -0.72, 0, H, 0, 10); h.torus('L', 0.3, 0.025, -0.2, 0.3, -0.72, 0, H, 0, 10);
    h.cyl('M', 0.2, 0.2, 0.05, 8, 0.24, 0.75, -0.2); h.box('L', 0.1, 0.03, 0.03, 0.24, 0.79, -0.2); h.gbox('R', 2.0, 0.08, 0.03, 0.03, -0.2, 0.74, 0.3);
  } else {
    h.cyl('cream', 0.5, 0.6, 1.0, 12, 0, 0.5, 0); h.cyl('L', 0.52, 0.52, 0.24, 12, 0, 1.1, 0); h.ball('L', 0.5, 1, 0, 1.2, 0, 1, 0.5, 1);
    for (let i = 0; i < 5; i++) h.box('K', 0.06, 0.03, 0.06, Math.cos(i * 1.26) * 0.24, 1.44, Math.sin(i * 1.26) * 0.24);
    h.sym((s) => { h.tube('K', 0.08, 0.7, 6, s * 0.24, 0.5, 0.8); h.box('eye', 0.1, 0.14, 0.04, s * 0.18, 0.8, 0.56); });
    h.box('cheek', 0.2, 0.04, 0.04, 0, 0.66, 0.59); h.sym((s) => h.box('cheek', 0.1, 0.07, 0.04, s * 0.32, 0.72, 0.5)); h.box('tomato', 0.3, 0.1, 0.05, 0, 0.42, 0.6); h.box('tomato', 0.08, 0.14, 0.06, 0, 0.42, 0.62); h.box('A', 0.8, 0.14, 0.05, 0, 0.3, 0.6);
    // a label band top and bottom, a ribbed cap, a side handle, a bow tie, and a shine down the glass
    h.torus('B', 0.6, 0.035, 0, 0.14, 0); h.torus('B', 0.53, 0.03, 0, 0.9, 0); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; h.box('K', 0.03, 0.2, 0.03, Math.cos(a) * 0.53, 1.1, Math.sin(a) * 0.53, 0, -a, 0); }
    h.torus('L', 0.2, 0.04, -0.62, 0.55, 0, 0, 0, 0, 8); h.box(0xffffff, 0.05, 0.5, 0.02, 0.3, 0.6, 0.46, 0, 0.5, 0);
    h.sym((s) => { h.cone('B', 0.1, 0.18, 4, s * 0.12, 0.16, 0.62, 0, 0, s * H); h.tube('L', 0.1, 0.06, 6, s * 0.24, 0.5, 1.14); }); h.ball('cream', 0.05, 0, 0, 0.16, 0.64);
  }
  const head = h.build(mat);
  head.position.y = 1.2;
  group.add(head);
  // something that keeps turning on top: a search radar (war) / the grinder crank (market)
  const d = nb(pal);
  if (hz()) { d.cyl('K', 0.03, 0.04, 0.5, 5, 0, 0.25, 0); d.cyl('L', 0.3, 0.3, 0.03, 10, 0, 0.56, 0.06, 1.1); d.torus('K', 0.3, 0.02, 0, 0.56, 0.06, 1.1 + H, 0, 0, 10); d.cyl('K', 0.015, 0.015, 0.2, 3, 0, 0.6, 0.14, 1.1); d.gball('G', 2.4, 0.04, 0, 0, 0.64, 0.22); d.box('M', 0.5, 0.04, 0.06, 0, 0.36, 0); }
  else { d.cyl('L', 0.1, 0.12, 0.1, 8, 0, 0.05, 0); d.box('K', 0.4, 0.04, 0.06, 0.16, 0.12, 0); d.cyl('wood', 0.05, 0.05, 0.16, 6, 0.34, 0.22, 0); d.ball('B', 0.07, 0, 0.34, 0.33, 0); }
  const dish = d.build(mat);
  dish.position.set(hz() ? -0.36 : 0, hz() ? 0.66 : 1.44, hz() ? -0.36 : 0);
  head.add(dish);
  return { group, head, dish };
}

// Small autonomous drone (wingman + enemy drones share the silhouette).
// The barricade a cover pack puts down (game/framefx.js): 5.2 wide along x, facing +z, standing on y = 0.
// Market: a gingerbread counter with piped icing, gumdrops and candy-cane posts. War: three steel plates on splayed feet.
export function buildBarricade(pal, mat) {
  const group = new THREE.Group(), b = nb(pal), W = 5.2;
  if (hz()) {
    for (let i = -1; i <= 1; i++) { const x = i * (W / 3); b.cbox('M', W / 3 - 0.08, 1.5, 0.22, x, 0.85, 0, 0.05); b.cbox('A', W / 3 - 0.5, 0.5, 0.06, x, 1.1, 0.13, 0.02); bolts(b, [[x - 0.7, 1.45, 0.12], [x + 0.7, 1.45, 0.12], [x - 0.7, 0.3, 0.12], [x + 0.7, 0.3, 0.12]], 'L', 0.07); }
    for (let i = 0; i < 12; i++) b.box(i % 2 ? 'B' : 'K', W / 12, 0.16, 0.05, -W / 2 + (i + 0.5) * (W / 12), 0.5, 0.13);
    b.cbox('K', W + 0.1, 0.12, 0.3, 0, 1.64, 0, 0.03);
    for (const s of [-1, 1]) for (const z of [-1, 1]) b.cbox('K', 0.16, 0.9, 0.16, s * (W / 2 - 0.2), 0.42, z * 0.42, 0.03, z * 0.5, 0, 0);
    b.gbox('G', 2.2, 1.2, 0.06, 0.05, 0, 1.36, 0.13);
  } else {
    b.rbox(0xb06a2a, W, 1.4, 0.34, 0, 0.8, 0, 0.1);
    for (let i = 0; i < 13; i++) b.ball('cream', 0.16, 0, -W / 2 + 0.2 + i * ((W - 0.4) / 12), 1.5, 0, 1, 0.7, 1.3);
    for (let i = 0; i < 5; i++) b.ball([0xff5a7a, 0x6fd0ff, 0xffd84a, 0x8dff6a, 0xff8ab0][i], 0.17, 0, -W / 2 + 0.6 + i * ((W - 1.2) / 4), 1.7, 0, 1, 0.9, 1);
    for (let i = 0; i < 9; i++) b.box('cream', 0.26, 0.05, 0.03, -W / 2 + 0.5 + i * ((W - 1) / 8), 0.9 + (i % 2 ? 0.14 : -0.14), 0.18, 0, 0, i % 2 ? 0.5 : -0.5);
    for (const s of [-1, 1]) { b.cyl('cream', 0.14, 0.14, 1.9, 8, s * (W / 2 - 0.08), 0.95, 0); for (let k = 0; k < 4; k++) b.torus(0xd8442f, 0.145, 0.03, s * (W / 2 - 0.08), 0.3 + k * 0.45, 0); }
  }
  group.add(b.build(mat));
  return { group };
}

export function buildDrone(pal, mat) {
  const group = new THREE.Group();
  const b = nb(pal);
  if (!hz()) { b.ball('B', 0.2, 0, 0.2, 0.08, -0.3); b.ball('B', 0.2, 0, -0.2, 0.08, -0.3); b.sym((s) => { b.box('eyeW', 0.14, 0.14, 0.04, s * 0.16, 0.1, 0.3); b.box('eye', 0.07, 0.08, 0.05, s * 0.16, 0.09, 0.31); b.box('cheek', 0.1, 0.05, 0.03, s * 0.3, 0.0, 0.3); b.tbox('cream', 0.5, 0.03, 0.3, 0.6, 0.6, s * 0.5, 0.2, -0.05, 0, 0, s * 0.3); }); }
  else { b.cbox('M', 0.5, 0.14, 0.5, 0, 0.14, -0.1, 0.04); b.sym((s) => { b.cone('M', 0.05, 0.3, 4, s * 0.2, -0.24, 0.2, Math.PI); b.gbox('R', 2.0, 0.05, 0.05, 0.05, s * 0.44, 0.2, -0.2); }); }
  b.ball('A', 0.36, 1, 0, 0, 0, 1, 0.7, 1.15);
  b.cbox('M', 0.9, 0.08, 0.2, 0, 0.08, -0.05, 0.02);
  b.gball('G', 2.6, 0.13, 0, 0, -0.02, 0.36);
  b.torus('K', 0.16, 0.03, 0, -0.02, 0.34, 0, 0, 0, 8);
  b.tube('K', 0.05, 0.4, 6, 0, -0.2, 0.3);
  b.sym((s) => { b.cyl('K', 0.06, 0.06, 0.14, 6, s * 0.45, 0.14, -0.05); b.box('B', 0.04, 0.2, 0.3, s * 0.3, -0.06, -0.1); });
  b.tbox('B', 0.08, 0.3, 0.3, 1, 0.4, 0, 0.3, -0.3);
  if (hz()) { // hull seams, landing skids, a sensor pair, rotor hubs, an ammunition box, a muzzle shroud, exhaust slits and a whip aerial
    b.sym((s) => { b.cbox('K', 0.03, 0.2, 0.5, s * 0.34, 0.02, 0, 0.01); b.tube('M', 0.03, 0.7, 4, s * 0.26, -0.32, 0); b.cyl('K', 0.015, 0.015, 0.14, 3, s * 0.26, -0.25, 0.2); b.cyl('K', 0.015, 0.015, 0.14, 3, s * 0.26, -0.25, -0.2); b.gball('G', 2.2, 0.04, 0, s * 0.15, 0.1, 0.36); b.cyl('K', 0.1, 0.1, 0.04, 8, s * 0.45, 0.2, -0.05); b.ball('L', 0.03, 0, s * 0.3, 0.14, 0.2); b.ball('L', 0.03, 0, s * 0.3, 0.14, -0.3); });
    b.cbox('K', 0.16, 0.12, 0.2, 0, -0.27, 0.08, 0.02); b.box('B', 0.17, 0.03, 0.21, 0, -0.27, 0.08); b.tube('L', 0.065, 0.08, 6, 0, -0.2, 0.52);
    for (let i = 0; i < 3; i++) b.gbox('R', 1.8, 0.2, 0.015, 0.02, 0, 0.08 - i * 0.05, -0.42);
    b.flex(0.5, true); b.cyl('L', 0.012, 0.012, 0.5, 3, -0.12, 0.4, -0.3); b.gball('R', 2.4, 0.035, 0, -0.12, 0.66, -0.3); b.flex(0);
  } else { // a striped abdomen, feelers that bob, six little legs, veins in the wings, a leaf cap and a smile
    for (let i = 0; i < 3; i++) b.torus(i % 2 ? 'B' : 'K', 0.3 - i * 0.06, 0.03, 0, 0, -0.14 - i * 0.1, 0, 0, 0, 10);
    b.sym((s) => { b.flex(0.5, true); b.cyl('K', 0.012, 0.012, 0.3, 3, s * 0.1, 0.36, 0.22, 0.3, 0, s * -0.3); b.ball('B', 0.045, 0, s * 0.15, 0.5, 0.27); b.flex(0); for (let i = 0; i < 3; i++) b.cyl('K', 0.015, 0.015, 0.2, 3, s * 0.2, -0.26, 0.14 - i * 0.14, 0, 0, s * 0.4); b.box('B', 0.3, 0.012, 0.02, s * 0.5, 0.222, -0.02, 0, 0, s * 0.3); b.box('B', 0.02, 0.012, 0.22, s * 0.56, 0.24, -0.05, 0, 0, s * 0.3); });
    b.ball('leaf', 0.08, 0, 0, 0.27, -0.02, 1.4, 0.4, 1); b.box('eye', 0.1, 0.02, 0.03, 0, -0.08, 0.345); b.ball(0xffffff, 0.035, 0, 0.05, 0.03, 0.47);
  }
  smallWar(b, mat, 'drone');
  group.add(b.build(mat));
  const rotors = [1, -1].map((s) => {
    const r = nb(pal);
    r.ao = 0;
    r.box('L', 0.6, 0.03, 0.08).box('L', 0.08, 0.03, 0.6);
    return put(group, r.build(mat), s * 0.45, 0.24, -0.05);
  });
  return { group, rotors, muzzle: [0, -0.2, 0.52] };
}

// Gravy boat / cryo sprayer
function w_gravy(pal, mat) {
  const b = nb(pal);
  mount(b, 0.34, 0.34, 0.5);
  if (hz()) {
    b.cyl('A', 0.26, 0.26, 0.7, 10, 0, 0.02, 0.56, H); b.torus('L', 0.27, 0.04, 0, 0.02, 0.3, 0, 0, 0, 10); b.torus('L', 0.27, 0.04, 0, 0.02, 0.82, 0, 0, 0, 10);
    b.gcyl('G', 2.2, 0.2, 0.2, 0.3, 8, 0, 0.02, 0.56, H); b.tube('K', 0.12, 0.5, 8, 0, 0, 1.16); b.cone('L', 0.2, 0.2, 8, 0, 0, 1.44, -H);
    b.sym((s) => b.cyl('K', 0.03, 0.03, 0.6, 5, s * 0.22, 0.22, 0.6, H));
  } else {
    b.lathe('cream', [[0, 0], [0.26, 0.04], [0.34, 0.22], [0.3, 0.4], [0.32, 0.44], [0, 0.44]], 12, 0, -0.2, 0.56, 0, 0, 0, 1, 1.5);
    b.cyl(0x8a5a2a, 0.27, 0.27, 0.03, 12, 0, 0.21, 0.56); b.lathe('cream', [[0.12, 0], [0.09, 0.3], [0.06, 0.42], [0, 0.43]], 8, 0, 0.1, 0.9, H * 0.8);
    b.torus('cream', 0.16, 0.04, 0, 0.04, 0.06, 0, H, 0, 8); b.torus('L', 0.3, 0.025, 0, 0.22, 0.56, H, 0, 0, 12);
    for (let i = 0; i < 3; i++) b.ball(0x8a5a2a, 0.05, 0, (i - 1) * 0.1, 0.24, 0.5 + i * 0.06);
  }
  return { group: b.build(mat), muzzle: [0, 0.1, 1.4] };
}
// Croissant / arc glaive (a crescent that spins in the hand)
function w_boomer(pal, mat) {
  const group = new THREE.Group();
  const b = nb(pal);
  mount(b, 0.3, 0.3, 0.4);
  b.tube('K', 0.08, 0.5, 6, 0, 0, 0.5); b.cbox('A', 0.3, 0.14, 0.2, 0, 0, 0.72, 0.03);
  group.add(b.build(mat));
  const c = nb(pal);
  for (let i = 0; i < 7; i++) {
    const a = -1.2 + i * 0.4, r = 0.46, k = 1 - Math.abs(i - 3) / 4.2;
    if (hz()) { c.cbox(i % 2 ? 'L' : 'A', 0.08, 0.2 * k + 0.06, 0.26, Math.sin(a) * r, Math.cos(a) * r - 0.3, 0, 0.02, 0, 0, -a); c.gbox('G', 2.2, 0.03, 0.04, 0.2, Math.sin(a) * (r + 0.1), Math.cos(a) * (r + 0.1) - 0.3, 0); }
    else c.ball(i % 2 ? 'toast' : 'crust', 0.2 * k + 0.07, 0, Math.sin(a) * r, Math.cos(a) * r - 0.3, 0, 1.1, 1, 0.8);
  }
  if (!hz()) for (let i = 0; i < 5; i++) c.box('butter', 0.05, 0.03, 0.05, Math.sin(-0.8 + i * 0.4) * 0.46, Math.cos(-0.8 + i * 0.4) * 0.5 - 0.26, 0.14);
  const spin = put(group, c.build(mat), 0, 0, 1.0);
  return { group, muzzle: [0, 0, 1.2], spin, idleSpin: hz() ? 9 : 5 };
}
// Kebab skewer / harpoon driver
function w_skewer(pal, mat) {
  const b = nb(pal);
  mount(b, 0.32, 0.32, 0.5);
  b.cbox('A', 0.36, 0.3, 0.8, 0, 0, 0.5, 0.05); b.cbox('B', 0.4, 0.1, 0.5, 0, 0.2, 0.44, 0.03);
  b.sym((s) => { b.cbox('M', 0.08, 0.2, 0.9, s * 0.22, 0, 0.7, 0.02); b.cyl('L', 0.03, 0.03, 0.8, 5, s * 0.22, 0.14, 0.9, H * 0.92); bolts(b, [[s * 0.24, 0, 0.3], [s * 0.24, 0, 1.0]]); });
  b.tube('L', 0.035, 1.5, 6, 0, 0, 1.4); b.cone('L', 0.07, 0.24, 4, 0, 0, 2.24, H);
  if (hz()) { b.gbox('G', 2.2, 0.05, 0.05, 0.5, 0, 0.26, 0.5); b.cone('M', 0.12, 0.2, 4, 0, 0, 2.02, -H); }
  else { const food = ['meat', 'tomato', 'lettuce', 'meat', 'cheese']; food.forEach((f, i) => b.rbox(f, 0.2 - (i % 2) * 0.03, 0.2 - (i % 2) * 0.03, 0.15, 0, 0, 1.2 + i * 0.17, 0.04, 0, 0, i * 0.5)); }
  return { group: b.build(mat), muzzle: [0, 0, 2.3] };
}
// Soda fizz / shock carbine
function w_fizz(pal, mat) {
  const b = nb(pal);
  mount(b, 0.3, 0.3, 0.44);
  if (hz()) {
    b.cbox('A', 0.3, 0.32, 0.9, 0, 0, 0.6, 0.05); b.sym((s) => { b.tube('L', 0.035, 0.8, 5, s * 0.1, 0.02, 1.3); for (let i = 0; i < 4; i++) b.torus('K', 0.07, 0.02, s * 0.1, 0.02, 1.0 + i * 0.18, 0, 0, 0, 6); });
    b.gbox('G', 2.6, 0.06, 0.12, 0.6, 0, 0.02, 1.3); b.cbox('B', 0.34, 0.08, 0.4, 0, 0.2, 0.5, 0.02);
  } else {
    b.lathe(0x6a2a1a, [[0.2, 0], [0.22, 0.1], [0.22, 0.6], [0.12, 0.8], [0.08, 0.96], [0.1, 1.0], [0, 1.0]], 12, 0, 0, 0.3, H);
    b.cyl('cream', 0.225, 0.225, 0.3, 12, 0, 0, 0.7, H); b.cyl('L', 0.1, 0.1, 0.07, 8, 0, 0, 1.32, H);
    b.cyl(0xff5a7a, 0.03, 0.03, 0.6, 5, 0.1, 0.2, 1.0, H * 0.7); for (let i = 0; i < 4; i++) b.ball('L', 0.04, 0, (pr2(i) - 0.5) * 0.3, 0.2 + pr2(i + 2) * 0.1, 0.5 + i * 0.16);
  }
  return { group: b.build(mat), muzzle: [0, 0, 1.5] };
}
// Fondue pot / napalm lobber
function w_fondue(pal, mat) {
  const b = nb(pal);
  mount(b, 0.36, 0.36, 0.5);
  b.lathe(hz() ? 'A' : 'pot', [[0, 0], [0.3, 0.03], [0.4, 0.2], [0.4, 0.5], [0.34, 0.56], [0, 0.56]], 12, 0, -0.24, 0.6);
  b.torus(hz() ? 'L' : 'pot', 0.4, 0.04, 0, 0.3, 0.6, H, 0, 0, 12);
  b.gcyl(hz() ? 'R' : 'cheese', hz() ? 2.4 : 1.2, 0.34, 0.34, 0.03, 12, 0, 0.3, 0.6);
  b.tube(hz() ? 'M' : 'K', 0.2, 0.7, 10, 0, 0.04, 1.2); b.tube('L', 0.23, 0.08, 10, 0, 0.04, 1.54);
  b.sym((s) => { b.cyl('K', 0.03, 0.03, 0.5, 5, s * 0.44, 0.06, 0.6); bolts(b, [[s * 0.42, 0.26, 0.6]]); });
  if (hz()) { b.gbox('G', 2.0, 0.05, 0.3, 0.05, 0, 0, 1.0); b.cyl('L', 0.04, 0.04, 0.5, 5, 0.3, 0.4, 0.3, 0.5); }
  else { b.cyl('woodD', 0.02, 0.02, 0.7, 4, 0.14, 0.56, 0.5, 0.5, 0, 0.3); b.rbox('toast', 0.12, 0.12, 0.12, 0.24, 0.84, 0.66, 0.02); for (let i = 0; i < 3; i++) b.ball('cheese', 0.06, 0, Math.cos(i * 2.1) * 0.36, 0.14 - i * 0.07, 0.6 + Math.sin(i * 2.1) * 0.36); }
  b.gbox(hz() ? 'R' : 'G', 2.2, 0.3, 0.05, 0.3, 0, -0.3, 0.6);
  return { group: b.build(mat), muzzle: [0, 0.04, 1.6] };
}
// Lunch box / sentry pod
function b_sentry(pal, mat) {
  const b = nb(pal);
  b.cbox('M', 0.9, 0.3, 0.3, 0, 0.4, -0.2, 0.05);
  b.rbox(hz() ? 'A' : 'B', 1.0, 0.8, 0.6, 0, 1.0, -0.36, 0.1); b.rbox(hz() ? 'B' : 'cream', 1.04, 0.14, 0.64, 0, 1.2, -0.36, 0.04);
  b.torus('L', 0.2, 0.04, 0, 1.5, -0.36, 0, 0, 0, 8); b.sym((s) => { b.box('L', 0.1, 0.16, 0.06, s * 0.3, 1.2, -0.18); bolts(b, [[s * 0.44, 0.7, -0.19], [s * 0.44, 1.34, -0.19]]); });
  if (hz()) { b.gbox('G', 2.2, 0.5, 0.06, 0.04, 0, 0.86, -0.18); b.sym((s) => b.tube('K', 0.06, 0.4, 6, s * 0.2, 1.0, -0.76)); }
  else { b.box('tomato', 0.3, 0.3, 0.04, 0, 0.84, -0.18); b.box('cream', 0.2, 0.08, 0.05, 0, 0.84, -0.17); b.box('cream', 0.08, 0.2, 0.05, 0, 0.84, -0.17); }
  return { group: b.build(mat), ports: [[0, 1.6, -0.5]] };
}
// Tea cosy / stasis field
function b_field(pal, mat) {
  const b = nb(pal);
  b.cbox('M', 0.8, 0.3, 0.3, 0, 0.4, -0.2, 0.05);
  if (hz()) {
    b.cyl('A', 0.46, 0.5, 0.5, 10, 0, 0.9, -0.36); b.gcyl('G', 2.4, 0.4, 0.4, 0.12, 10, 0, 1.24, -0.36); b.cyl('L', 0.48, 0.48, 0.08, 10, 0, 1.36, -0.36);
    for (let i = 0; i < 4; i++) { const a = i * H + 0.78; b.cbox('B', 0.1, 0.8, 0.1, Math.cos(a) * 0.5, 1.0, -0.36 + Math.sin(a) * 0.5, 0.02); } b.gball('G', 2.8, 0.14, 0, 0, 1.62, -0.36);
  } else {
    b.lathe('B', [[0, 0], [0.5, 0.04], [0.56, 0.3], [0.44, 0.62], [0.2, 0.8], [0, 0.84]], 12, 0, 0.6, -0.36);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.box('cream', 0.05, 0.6, 0.05, Math.cos(a) * 0.5, 0.92, -0.36 + Math.sin(a) * 0.5, 0, 0, Math.cos(a) * 0.3); }
    b.ball('cherry', 0.12, 0, 0, 1.5, -0.36); b.lathe('cream', [[0.08, 0], [0.06, 0.3], [0.04, 0.38], [0, 0.39]], 6, 0.5, 1.0, -0.36, 0, 0, -1.0); b.torus('cream', 0.16, 0.04, -0.6, 1.0, -0.36, 0, 0, 0, 8);
  }
  return { group: b.build(mat) };
}
// Birthday candles / fire ring
function b_ring(pal, mat) {
  const b = nb(pal);
  b.cbox('M', 0.9, 0.3, 0.3, 0, 0.4, -0.2, 0.05);
  b.cyl(hz() ? 'A' : 'cake', 0.6, 0.6, 0.4, 14, 0, 0.84, -0.4); b.cyl(hz() ? 'L' : 'cream', 0.62, 0.62, 0.1, 14, 0, 1.08, -0.4);
  if (!hz()) for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + 0.2; b.box('cream', 0.1, 0.14 + (i % 3) * 0.07, 0.06, Math.cos(a) * 0.61, 1.0 - (i % 3) * 0.035, -0.4 + Math.sin(a) * 0.61, 0, -a + H, 0); }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU, x = Math.cos(a) * 0.4, z = -0.4 + Math.sin(a) * 0.4;
    b.cyl(hz() ? 'K' : (i % 2 ? 'B' : 'cream'), 0.05, 0.05, 0.44, 6, x, 1.34, z);
    b.flex(0.4, true); b.gbox(hz() ? 'R' : 'G', 2.6, 0.07, 0.14, 0.07, x, 1.64, z); b.flex(0);
  }
  return { group: b.build(mat) };
}

// Gumball machine / ricochet gun
function w_gumball(pal, mat) {
  const b = nb(pal);
  mount(b, 0.32, 0.32, 0.46);
  if (hz()) { b.cbox('A', 0.4, 0.4, 0.7, 0, 0.04, 0.6, 0.06); b.cyl('M', 0.26, 0.26, 0.3, 8, 0, 0.36, 0.5); b.gcyl('G', 2.0, 0.2, 0.2, 0.32, 8, 0, 0.36, 0.5); b.tube('K', 0.13, 0.7, 8, 0, 0.02, 1.2); b.tube('L', 0.16, 0.1, 8, 0, 0.02, 1.5); }
  else {
    b.cyl('tomato', 0.3, 0.34, 0.3, 12, 0, -0.06, 0.6); b.ball(0xdff4ff, 0.34, 2, 0, 0.36, 0.6); b.cyl('tomato', 0.16, 0.2, 0.1, 10, 0, 0.7, 0.6);
    const cols = [0xff5a7a, 0xffd84a, 0x6fd0ff, 0x8dff6a, 0xc48aff];
    for (let i = 0; i < 9; i++) b.ball(cols[i % 5], 0.09, 0, (pr2(i) - 0.5) * 0.4, 0.24 + pr2(i + 4) * 0.28, 0.6 + (pr2(i + 8) - 0.5) * 0.4);
    b.tube('L', 0.11, 0.5, 8, 0, -0.04, 1.1); b.box('L', 0.14, 0.14, 0.05, 0, -0.06, 0.92); b.torus('K', 0.08, 0.02, 0.3, -0.06, 0.6, 0, H, 0, 6);
  }
  return { group: b.build(mat), muzzle: [0, 0, 1.5] };
}
// Whirlpool whisk / singularity caster (the rings counter-rotate)
function w_vortex(pal, mat) {
  const group = new THREE.Group();
  const b = nb(pal);
  mount(b, 0.34, 0.34, 0.5);
  b.cbox('A', 0.38, 0.38, 0.5, 0, 0, 0.46, 0.06); b.tube('K', 0.1, 0.6, 8, 0, 0, 0.9);
  b.sym((s) => { b.cbox('M', 0.08, 0.16, 0.7, s * 0.26, 0, 0.7, 0.02); bolts(b, [[s * 0.28, 0.06, 0.4]]); });
  group.add(b.build(mat));
  const r = nb(pal);
  r.gball(hz() ? 'G' : 0xc48aff, 2.6, 0.16, 1, 0, 0, 0);
  for (let i = 0; i < 3; i++) r.torus(i % 2 ? 'L' : (hz() ? 'A' : 'B'), 0.2 + i * 0.08, 0.03, 0, 0, 0, i * 0.9, i * 0.7, 0, 10);
  if (!hz()) for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; r.cyl('L', 0.012, 0.012, 0.5, 4, Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0.05, H); }
  const spin = put(group, r.build(mat), 0, 0, 1.3);
  return { group, muzzle: [0, 0, 1.6], spin, idleSpin: 7 };
}
// Popping candy / cluster shell
function w_popcandy(pal, mat) {
  const b = nb(pal);
  mount(b, 0.36, 0.36, 0.5);
  b.cbox(hz() ? 'A' : 'B', 0.46, 0.46, 0.7, 0, 0.02, 0.56, 0.08);
  for (let i = 0; i < 4; i++) { const x = (i % 2 ? 1 : -1) * 0.11, y = (i < 2 ? 1 : -1) * 0.11 + 0.02; b.tube(hz() ? 'M' : 'K', 0.095, 0.7, 8, x, y, 1.1); b.tube('L', 0.11, 0.06, 8, x, y, 1.44); if (hz()) b.gtube('R', 2.2, 0.06, 0.03, 6, x, y, 1.46); }
  if (!hz()) { const cols = [0xff5a7a, 0x6fd0ff, 0xffd84a, 0x8dff6a]; for (let i = 0; i < 10; i++) b.box(cols[i % 4], 0.07, 0.07, 0.07, (pr2(i) - 0.5) * 0.44, 0.27, 0.3 + pr2(i + 3) * 0.5, pr2(i), pr2(i + 1), 0); b.box('cream', 0.48, 0.1, 0.3, 0, 0.04, 0.5); }
  else { b.cbox('B', 0.5, 0.1, 0.3, 0, 0.27, 0.5, 0.02); bolts(b, [[0.24, 0.2, 0.86], [-0.24, 0.2, 0.86], [0.24, -0.16, 0.86], [-0.24, -0.16, 0.86]]); }
  return { group: b.build(mat), muzzle: [0, 0.02, 1.5] };
}
// Bendy straw / siphon beam
function w_straw(pal, mat) {
  const b = nb(pal);
  mount(b, 0.3, 0.3, 0.44);
  if (hz()) {
    b.cyl('A', 0.2, 0.24, 0.6, 10, 0, 0, 0.5, H); b.gcyl('R', 2.0, 0.16, 0.16, 0.36, 8, 0, 0.26, 0.4); b.cyl('L', 0.18, 0.18, 0.06, 8, 0, 0.46, 0.4);
    b.tube('K', 0.06, 0.9, 6, 0, 0, 1.2); for (let i = 0; i < 3; i++) b.torus('L', 0.11, 0.025, 0, 0, 0.96 + i * 0.22, 0, 0, 0, 8); b.gtube('R', 2.6, 0.05, 0.05, 6, 0, 0, 1.68);
    b.cyl('K', 0.03, 0.03, 0.5, 5, 0.14, 0.2, 0.7, H * 0.7);
  } else {
    b.lathe(0xdff4ff, [[0.16, 0], [0.2, 0.1], [0.24, 0.6], [0.26, 0.64], [0, 0.64]], 12, 0, -0.2, 0.5); b.cyl(0xff8ab0, 0.21, 0.19, 0.4, 12, 0, 0.12, 0.5);
    b.ball('cherry', 0.08, 0, 0.1, 0.46, 0.44); b.box('lettuce', 0.12, 0.03, 0.08, -0.08, 0.46, 0.56);
    for (let i = 0; i < 5; i++) b.tube(i % 2 ? 'tomato' : 'cream', 0.045, 0.2, 6, 0, 0.3, 0.7 + i * 0.2); b.cyl('cream', 0.045, 0.045, 0.3, 6, 0, 0.42, 0.56, 0.5);
  }
  return { group: b.build(mat), muzzle: [0, hz() ? 0 : 0.3, 1.74] };
}
// Trapdoor / blink drive
function b_blink(pal, mat) {
  const b = nb(pal);
  b.cbox('M', 0.8, 0.3, 0.3, 0, 0.4, -0.2, 0.05);
  b.torus(hz() ? 'A' : 'wood', 0.5, 0.09, 0, 1.0, -0.36, 0, 0, 0, 14); b.gcyl('G', hz() ? 2.6 : 1.6, 0.42, 0.42, 0.04, 14, 0, 1.0, -0.36, H);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.cbox(hz() ? 'B' : 'woodD', 0.12, 0.12, 0.16, Math.cos(a) * 0.5, 1.0 + Math.sin(a) * 0.5, -0.36, 0.02); }
  b.sym((s) => { b.cyl('K', 0.04, 0.04, 0.7, 5, s * 0.36, 0.66, -0.3, 0, 0, s * 0.3); if (hz()) b.gbox('G', 2.2, 0.05, 0.3, 0.05, s * 0.62, 1.0, -0.36); else b.box('L', 0.1, 0.14, 0.06, s * 0.3, 1.36, -0.28); });
  return { group: b.build(mat) };
}
// Picnic blanket / repair beacon
function b_picnic(pal, mat) {
  const b = nb(pal);
  b.cbox('M', 0.8, 0.3, 0.3, 0, 0.4, -0.2, 0.05);
  if (hz()) { b.cyl('A', 0.3, 0.4, 0.9, 8, 0, 1.0, -0.4); for (let i = 0; i < 3; i++) b.gcyl('G', 2.2, 0.34 - i * 0.03, 0.34 - i * 0.03, 0.05, 8, 0, 0.8 + i * 0.26, -0.4); b.cyl('L', 0.03, 0.03, 0.6, 5, 0, 1.7, -0.4); b.gball('G', 2.8, 0.1, 0, 0, 2.02, -0.4); b.sym((s) => b.cbox('B', 0.08, 0.6, 0.3, s * 0.4, 0.9, -0.4, 0.02)); }
  else {
    b.cyl('tomato', 0.3, 0.3, 0.9, 12, 0, 1.0, -0.4, 0, 0, H); for (let i = -2; i <= 2; i++) b.cyl('cream', 0.305, 0.305, 0.07, 12, i * 0.18, 1.0, -0.4, 0, 0, H);
    b.sym((s) => b.torus('wood', 0.12, 0.03, s * 0.2, 1.3, -0.4, 0, H, 0, 8)); b.rbox('wood', 0.5, 0.3, 0.4, 0, 1.5, -0.4, 0.06); b.torus('woodD', 0.18, 0.03, 0, 1.7, -0.4, 0, 0, 0, 8);
    b.box('lettuce', 0.3, 0.05, 0.3, 0.06, 1.67, -0.4, 0, 0.4, 0);
  }
  return { group: b.build(mat) };
}
// Sprinkler / orbital strike designator
function b_barrage(pal, mat) {
  const b = nb(pal);
  b.cbox('M', 0.9, 0.3, 0.3, 0, 0.4, -0.2, 0.05);
  b.cyl('K', 0.06, 0.08, 0.9, 6, 0, 1.0, -0.4); b.cyl(hz() ? 'A' : 'L', 0.2, 0.26, 0.2, 10, 0, 0.6, -0.4);
  b.lathe(hz() ? 'A' : 'cream', [[0.04, 0], [0.3, 0.1], [0.5, 0.26], [0.52, 0.3], [0, 0.3]], 12, 0, 1.4, -0.4, -0.5);
  b.cyl('L', 0.02, 0.02, 0.4, 4, 0, 1.76, -0.6, -0.5); b.gball(hz() ? 'R' : 'G', 2.8, 0.08, 0, 0, 1.92, -0.7);
  b.sym((s) => { b.cyl('K', 0.03, 0.03, 0.6, 5, s * 0.3, 0.8, -0.4, 0, 0, s * 0.5); if (hz()) b.gbox('R', 2.0, 0.05, 0.05, 0.3, s * 0.2, 1.2, -0.3); else b.ball(0x6fd0ff, 0.06, 0, s * 0.4, 1.74, -0.5); });
  return { group: b.build(mat), ports: [[0, 1.9, -0.7]] };
}

// Wok burner / thermal repeater
function w_wok(pal, mat) {
  const b = nb(pal);
  mount(b, 0.32, 0.32, 0.46);
  b.cbox('A', 0.34, 0.3, 0.7, 0, 0, 0.56, 0.05);
  for (let i = 0; i < 4; i++) { if (hz()) b.gbox('R', 2.2, 0.36, 0.04, 0.06, 0, -0.1 + i * 0.07, 0.4 + i * 0.12); else b.box('K', 0.36, 0.03, 0.08, 0, 0.16, 0.34 + i * 0.13); }
  b.tube('K', 0.09, 0.8, 8, 0, 0, 1.2); for (let i = 0; i < 4; i++) b.torus('L', 0.11, 0.02, 0, 0, 0.96 + i * 0.16, 0, 0, 0, 8);
  if (hz()) b.gtube('R', 2.4, 0.07, 0.04, 8, 0, 0, 1.6);
  else { b.lathe('pot', [[0, 0], [0.2, 0.03], [0.34, 0.12], [0.4, 0.22], [0.38, 0.22], [0, 0.06]], 12, 0, 0.2, 0.5); b.cyl('wood', 0.03, 0.03, 0.4, 5, 0.5, 0.36, 0.5, 0, 0, H); b.gcyl('G', 1.4, 0.2, 0.2, 0.02, 10, 0, 0.3, 0.5); for (let i = 0; i < 4; i++) b.box(i % 2 ? 'lettuce' : 'tomato', 0.07, 0.05, 0.07, (pr2(i) - 0.5) * 0.3, 0.33, 0.5 + (pr2(i + 3) - 0.5) * 0.3); }
  return { group: b.build(mat), muzzle: [0, 0, 1.66] };
}
// Fortune cookies / seeker darts
function w_fortune(pal, mat) {
  const b = nb(pal);
  mount(b, 0.3, 0.3, 0.44);
  b.cbox(hz() ? 'A' : 'tomato', 0.4, 0.34, 0.6, 0, 0.02, 0.56, 0.06);
  for (const [x, y] of [[-0.1, 0.1], [0.1, 0.1], [-0.1, -0.08], [0.1, -0.08]]) { b.tube('K', 0.07, 0.3, 6, x, y, 0.98); if (hz()) b.gtube('G', 2.2, 0.045, 0.03, 6, x, y, 1.14); }
  if (hz()) { b.cbox('B', 0.44, 0.08, 0.3, 0, 0.22, 0.5, 0.02); b.cyl('L', 0.02, 0.02, 0.4, 4, 0.16, 0.4, 0.4); b.gball('G', 2.4, 0.05, 0, 0.16, 0.62, 0.4); }
  else { for (let i = 0; i < 3; i++) { b.torus('cake', 0.1, 0.06, (i - 1) * 0.13, 0.26, 0.5 + (i % 2) * 0.12, 0.4, i, 0, 6); b.box('cream', 0.03, 0.01, 0.18, (i - 1) * 0.13 + 0.06, 0.3, 0.6 + (i % 2) * 0.12, 0, 0.5, 0); } b.box('butter', 0.42, 0.05, 0.05, 0, 0.02, 0.87); }
  return { group: b.build(mat), muzzle: [0, 0.02, 1.2] };
}
// Meatball sub / arc mortar (barrel tilted up)
function w_meatball(pal, mat) {
  const b = nb(pal);
  mount(b, 0.36, 0.36, 0.5);
  b.cbox('M', 0.44, 0.24, 0.6, 0, -0.06, 0.5, 0.05);
  b.sym((s) => { b.cbox('A', 0.08, 0.4, 0.5, s * 0.24, 0.1, 0.56, 0.02); bolts(b, [[s * 0.28, 0.2, 0.5]]); });
  b.cyl(hz() ? 'A' : 'bun', 0.22, 0.26, 0.9, 10, 0, 0.34, 0.78, 0.9); b.cyl('L', 0.25, 0.25, 0.08, 10, 0, 0.6, 1.1, 0.9);
  if (hz()) { b.gcyl('R', 2.2, 0.16, 0.16, 0.03, 8, 0, 0.64, 1.15, 0.9); b.cyl('K', 0.03, 0.03, 0.5, 5, 0.3, 0.2, 0.9, 0.9); }
  else { for (let i = 0; i < 3; i++) b.ball('meat', 0.15, 0, 0, 0.3 + i * 0.13, 0.62 + i * 0.17); b.box('cheese', 0.3, 0.03, 0.5, 0, 0.5, 0.76, 0.66, 0, 0); b.box('lettuce', 0.34, 0.03, 0.3, 0, 0.24, 0.5, 0.66, 0, 0); }
  return { group: b.build(mat), muzzle: [0, 0.66, 1.2] };
}
// Snow cone / cryo beam
function w_snow(pal, mat) {
  const b = nb(pal);
  mount(b, 0.3, 0.3, 0.44);
  if (hz()) {
    b.cbox('A', 0.32, 0.32, 0.7, 0, 0, 0.56, 0.06); b.sym((s) => { b.cyl('L', 0.1, 0.1, 0.5, 8, s * 0.24, 0, 0.5, H); b.gcyl('G', 1.8, 0.07, 0.07, 0.52, 6, s * 0.24, 0, 0.5, H); });
    b.tube('K', 0.07, 0.7, 6, 0, 0, 1.2); b.cone('L', 0.16, 0.24, 6, 0, 0, 1.6, -H); b.gball('G', 2.8, 0.07, 0, 0, 0, 1.66);
  } else {
    b.lathe('cream', [[0.02, 0], [0.24, 0.5], [0.26, 0.54], [0, 0.54]], 10, 0, 0, 0.36, H);
    b.ball(0xdff4ff, 0.26, 1, 0, 0, 0.98); b.ball(0xff8ab0, 0.18, 0, 0.08, 0.1, 1.06, 1, 0.7, 1); b.ball(0x6fd0ff, 0.16, 0, -0.1, 0.06, 1.08, 1, 0.7, 1);
    for (let i = 0; i < 4; i++) b.box(i % 2 ? 'tomato' : 'butter', 0.5, 0.02, 0.04, 0, 0, 0.5 + i * 0.1, 0, 0, i * 0.8); b.cyl('tomato', 0.02, 0.02, 0.4, 4, 0.1, 0.3, 1.0, 0.3);
  }
  return { group: b.build(mat), muzzle: [0, 0, hz() ? 1.7 : 1.26] };
}
// Cardboard cutout / holo decoy
function b_cutout(pal, mat) {
  const b = nb(pal);
  b.cbox('M', 0.8, 0.3, 0.3, 0, 0.4, -0.2, 0.05);
  if (hz()) { b.cyl('A', 0.3, 0.36, 0.3, 8, 0, 0.7, -0.4); b.gcyl('G', 2.4, 0.22, 0.22, 0.04, 8, 0, 0.87, -0.4); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; b.cbox('B', 0.08, 0.5, 0.08, Math.cos(a) * 0.3, 1.1, -0.4 + Math.sin(a) * 0.3, 0.02, 0, 0, Math.cos(a) * -0.3); } b.gbox('G', 1.6, 0.5, 0.8, 0.02, 0, 1.5, -0.4); }
  else { b.box('wood', 0.7, 1.0, 0.05, 0, 1.2, -0.36); b.ball('wood', 0.26, 0, 0, 1.86, -0.36, 1, 1, 0.2); b.box('woodD', 0.06, 1.2, 0.06, 0, 1.0, -0.42, 0.3); b.box('eye', 0.06, 0.08, 0.03, 0.1, 1.9, -0.32); b.box('eye', 0.06, 0.08, 0.03, -0.1, 1.9, -0.32); b.box('tomato', 0.2, 0.04, 0.03, 0, 1.78, -0.32); b.box('cream', 0.4, 0.3, 0.03, 0, 1.3, -0.32); }
  return { group: b.build(mat) };
}
// Jelly mould / aegis charge
function b_jelly(pal, mat) {
  const b = nb(pal);
  b.cbox('M', 0.8, 0.3, 0.3, 0, 0.4, -0.2, 0.05);
  b.cyl(hz() ? 'A' : 'L', 0.56, 0.6, 0.12, 12, 0, 0.66, -0.4);
  if (hz()) { b.lathe('PD', [[0.5, 0], [0.46, 0.3], [0.3, 0.54], [0, 0.6]], 10, 0, 0.72, -0.4); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; b.gbox('G', 2.2, 0.06, 0.4, 0.06, Math.cos(a) * 0.46, 0.94, -0.4 + Math.sin(a) * 0.46); } b.gball('G', 2.6, 0.12, 0, 0, 1.36, -0.4); }
  else { b.flex(0.3); b.lathe(0xff6a8a, [[0.5, 0], [0.48, 0.2], [0.4, 0.4], [0.24, 0.56], [0, 0.6]], 12, 0, 0.72, -0.4); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.ball(0xff8aa8, 0.1, 0, Math.cos(a) * 0.44, 0.9, -0.4 + Math.sin(a) * 0.44, 1, 2.4, 1); } b.ball('cream', 0.14, 0, 0, 1.36, -0.4); b.ball('cherry', 0.07, 0, 0, 1.5, -0.4); b.flex(0); }
  return { group: b.build(mat) };
}
// Egg timer / chrono brake
function b_timer(pal, mat) {
  const b = nb(pal);
  b.cbox('M', 0.8, 0.3, 0.3, 0, 0.4, -0.2, 0.05);
  if (hz()) { b.torus('A', 0.44, 0.08, 0, 1.1, -0.36, 0, 0, 0, 12); b.gcyl('G', 2.2, 0.36, 0.36, 0.04, 12, 0, 1.1, -0.36, H); b.box('K', 0.04, 0.3, 0.05, 0, 1.24, -0.33); b.box('K', 0.2, 0.04, 0.05, 0.1, 1.1, -0.33); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; b.box('L', 0.04, 0.08, 0.04, Math.cos(a) * 0.44, 1.1 + Math.sin(a) * 0.44, -0.3); } }
  else { b.lathe('cream', [[0, 0], [0.3, 0.08], [0.4, 0.34], [0.34, 0.62], [0.16, 0.8], [0, 0.84]], 12, 0, 0.66, -0.4); b.cyl('L', 0.41, 0.41, 0.05, 12, 0, 1.0, -0.4); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.box('K', 0.03, 0.08, 0.03, Math.cos(a) * 0.4, 0.92, -0.4 + Math.sin(a) * 0.4); } b.box('tomato', 0.06, 0.06, 0.06, 0, 0.9, 0.0); b.cyl('L', 0.06, 0.06, 0.08, 6, 0, 1.52, -0.4); }
  return { group: b.build(mat) };
}

// Meat mallet / siege hammer
function w_tender(pal, mat) {
  const b = nb(pal);
  mount(b, 0.36, 0.38, 0.7);
  b.tube(hz() ? 'K' : 'wood', 0.075, 1.35, 8, 0, 0, 1.05);
  b.torus('L', 0.09, 0.025, 0, 0, 0.62, 0, 0, 0, 8);
  b.torus('L', 0.095, 0.028, 0, 0, 1.56, 0, 0, 0, 8);
  if (hz()) {
    b.cbox('A', 0.78, 0.42, 0.46, 0, 0.02, 1.92, 0.05);
    b.cbox('M', 0.34, 0.48, 0.52, 0, 0.02, 1.92, 0.04);
    b.sym((s) => {
      b.cbox('L', 0.08, 0.36, 0.38, s * 0.4, 0.02, 1.92, 0.02);
      b.gbox('G', 2.3, 0.03, 0.24, 0.24, s * 0.44, 0.02, 1.92);
      b.cyl('K', 0.035, 0.035, 0.85, 5, s * 0.16, -0.14, 1.15, H);
    });
    b.gtube('R', 2.1, 0.11, 0.14, 8, 0, 0.28, 1.84);
    bolts(b, [[0.24, 0.24, 1.92], [-0.24, 0.24, 1.92]]);
  } else {
    b.cyl('wood', 0.24, 0.24, 0.74, 12, 0, 0.02, 1.92, 0, 0, H);
    b.cyl('cheese', 0.25, 0.25, 0.16, 12, 0, 0.02, 1.92, 0, 0, H);
    b.sym((s) => {
      b.cyl('L', 0.23, 0.23, 0.05, 12, s * 0.38, 0.02, 1.92, 0, 0, H);
      for (let iy = -1; iy <= 1; iy++) for (let iz = -1; iz <= 1; iz++) {
        b.cone('L', 0.04, 0.06, 4, s * 0.43, 0.02 + iy * 0.09, 1.92 + iz * 0.09, 0, 0, -s * H);
      }
    });
    b.rbox('butter', 0.16, 0.07, 0.16, 0, 0.28, 1.94, 0.02, 0, 0.3, 0);
    b.ball('leaf', 0.05, 0, 0.08, 0.32, 1.9, 1.6, 0.4, 1);
  }
  return { group: b.build(mat), muzzle: [0, 0.02, 2.18] };
}
// Noodle whip / plasma flail
function w_lash(pal, mat) {
  const b = nb(pal);
  mount(b, 0.3, 0.32, 0.55);
  if (hz()) {
    b.cbox('A', 0.32, 0.28, 0.56, 0, 0, 0.48, 0.04);
    b.torus('L', 0.18, 0.03, 0, 0, 0.76, 0, 0, 0, 8);
    b.gcyl('G', 2.4, 0.13, 0.13, 0.22, 8, 0, 0, 0.62, H);
    for (let i = 0; i < 7; i++) {
      const t = i / 6, x = Math.sin(t * 4.2) * (0.05 + t * 0.14), y = Math.cos(t * 3.1) * 0.06, z = 0.92 + i * 0.24;
      b.cbox(i % 2 ? 'M' : 'L', 0.13 - t * 0.05, 0.13 - t * 0.05, 0.16, x, y, z, 0.02, 0, Math.cos(t * 4.2) * 0.28, 0);
      b.gball('G', 2.5, 0.055 - t * 0.015, 0, x, y, z + 0.09);
    }
    b.cone('L', 0.08, 0.24, 5, Math.sin(4.2) * 0.19, Math.cos(3.1) * 0.06, 2.56, H);
  } else {
    b.lathe('pot', [[0, 0], [0.18, 0.03], [0.22, 0.18], [0.2, 0.34], [0, 0.35]], 10, 0, -0.02, 0.42, H);
    b.torus('tomato', 0.21, 0.022, 0, -0.02, 0.68, 0, 0, 0, 10);
    b.sym((s) => b.cyl('woodD', 0.022, 0.014, 0.65, 5, s * 0.11, 0.12, 0.68, H * 0.92, s * -0.1, 0));
    for (let i = 0; i < 8; i++) {
      const t = i / 7, x = Math.sin(t * 4.5) * (0.06 + t * 0.16), y = Math.sin(t * 3.0) * 0.08, z = 0.84 + i * 0.22;
      b.ball('noodle', 0.085 - t * 0.025, 0, x, y, z, 0.9, 0.85, 1.8);
      if (i % 3 === 1) b.torus('leaf', 0.065, 0.018, x + 0.04, y + 0.05, z, H * 0.6, 0.4, 0, 7);
    }
    b.cyl('cream', 0.09, 0.09, 0.035, 10, -0.08, 0.16, 0.82, 0.4);
    b.torus('icing', 0.045, 0.014, -0.08, 0.18, 0.83, H + 0.4, 0, 0, 8);
  }
  return { group: b.build(mat), muzzle: [0, 0, 2.48] };
}
// Mandoline twin / backstab katar
function w_slicer(pal, mat) {
  const b = nb(pal);
  mount(b, 0.32, 0.28, 0.5);
  if (hz()) {
    b.cbox('A', 0.42, 0.2, 0.52, 0, 0, 0.46, 0.04);
    b.cbox('B', 0.36, 0.08, 0.34, 0, 0.13, 0.42, 0.02);
    b.sym((s) => {
      b.cyl('M', 0.03, 0.03, 0.42, 5, s * 0.2, 0, 0.44);
      b.tbox('L', 0.045, 0.22, 1.35, 1, 0.35, s * 0.14, 0, 1.34);
      b.gbox('G', 2.5, 0.025, 0.045, 1.25, s * 0.14, -0.09, 1.32);
    });
    b.box('K', 0.34, 0.05, 0.12, 0, 0, 0.82);
  } else {
    b.cbox('L', 0.44, 0.07, 1.32, 0, 0, 1.05, 0.02);
    b.sym((s) => b.cbox('leaf', 0.06, 0.14, 1.36, s * 0.23, 0.02, 1.05, 0.02));
    b.box('K', 0.38, 0.025, 0.18, 0, 0.045, 1.1, 0, 0.38, 0);
    b.cyl('tomato', 0.13, 0.15, 0.1, 10, 0, 0.11, 0.72);
    b.ball('tomato', 0.07, 0, 0, 0.2, 0.72);
    for (let i = 0; i < 3; i++) {
      const z = 1.28 + i * 0.18;
      b.cyl('leaf', 0.11, 0.11, 0.028, 10, (i - 1) * 0.06, 0.06 + i * 0.015, z, 0.18);
      b.cyl('cream', 0.08, 0.08, 0.03, 8, (i - 1) * 0.06, 0.062 + i * 0.015, z, 0.18);
    }
  }
  return { group: b.build(mat), muzzle: [0, 0, 1.9] };
}
// Salsa cup / concussion sling
function w_salsa(pal, mat) {
  const b = nb(pal);
  mount(b, 0.3, 0.3, 0.5);
  if (hz()) {
    b.cbox('A', 0.38, 0.24, 0.62, 0, 0, 0.48, 0.04);
    b.sym((s) => {
      b.cbox('M', 0.08, 0.14, 0.9, s * 0.19, 0.04, 0.96, 0.02);
      b.cyl('K', 0.035, 0.035, 0.72, 6, s * 0.19, -0.09, 0.88, H);
      b.gbox('G', 2.2, 0.03, 0.04, 0.6, s * 0.22, 0.05, 1.0);
    });
    b.cyl('K', 0.18, 0.14, 0.24, 8, 0, 0.02, 0.98, 0.55);
    b.torus('B', 0.18, 0.028, 0, 0.12, 1.04, 0.55 - H, 0, 0, 8);
  } else {
    b.cyl('wood', 0.075, 0.09, 0.6, 8, 0, -0.02, 0.42, H);
    b.sym((s) => {
      b.cyl('woodD', 0.045, 0.055, 0.62, 6, s * 0.16, 0.12, 0.82, H * 0.82, s * -0.22, 0);
      b.cyl('butter', 0.02, 0.02, 0.42, 5, s * 0.14, 0.2, 1.05, H * 0.9, s * 0.28, 0);
    });
    b.lathe('pot', [[0, 0], [0.2, 0.03], [0.25, 0.18], [0.23, 0.28], [0, 0.29]], 10, 0, 0.02, 1.12);
    b.cyl('tomato', 0.21, 0.21, 0.04, 10, 0, 0.29, 1.12);
    b.ball('leaf', 0.065, 0, 0.06, 0.34, 1.14, 1.5, 0.4, 1);
    b.box('cheese', 0.14, 0.03, 0.14, -0.08, 0.35, 1.08, 0.4, 0.3, 0.5);
  }
  return { group: b.build(mat), muzzle: [0, 0.18, 1.28] };
}
// Dim sum stack / carpet mortar
function w_dimsum(pal, mat) {
  const b = nb(pal);
  mount(b, 0.36, 0.36, 0.55);
  if (hz()) {
    b.cbox('A', 0.54, 0.44, 0.92, 0, 0.04, 0.68, 0.05);
    b.cbox('B', 0.56, 0.1, 0.4, 0, 0.24, 0.46, 0.02);
    for (let i = 0; i < 4; i++) {
      const z = 0.42 + i * 0.2, y = 0.22 + i * 0.03;
      b.cyl('K', 0.095, 0.1, 0.28, 8, (i % 2 ? 0.12 : -0.12), y, z, H - 0.55);
      b.gcyl('G', 2.0, 0.075, 0.075, 0.04, 8, (i % 2 ? 0.12 : -0.12), y + 0.12, z + 0.08, H - 0.55);
    }
    b.sym((s) => bolts(b, [[s * 0.26, 0.16, 0.44], [s * 0.26, 0.16, 0.92]]));
  } else {
    b.cbox('woodD', 0.44, 0.1, 0.86, 0, -0.1, 0.68, 0.03);
    for (let i = 0; i < 4; i++) {
      const y = 0.0 + i * 0.17, z = 0.72 + i * 0.04;
      b.cyl('wood', 0.28, 0.28, 0.15, 12, 0, y, z);
      b.torus('woodD', 0.285, 0.022, 0, y + 0.06, z);
    }
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.4;
      b.ball('cream', 0.1, 0, Math.cos(a) * 0.11, 0.63, 0.84 + Math.sin(a) * 0.11, 1, 0.82, 1);
    }
    b.sym((s) => b.cyl('tomato', 0.022, 0.016, 0.78, 5, s * 0.29, 0.24, 0.72, H * 0.85));
  }
  return { group: b.build(mat), muzzle: [0, 0.45, 1.08] };
}
// Watermelon sling / siege catapult
function w_melon(pal, mat) {
  const b = nb(pal);
  mount(b, 0.4, 0.4, 0.65);
  if (hz()) {
    b.cbox('M', 0.56, 0.22, 1.15, 0, -0.06, 0.76, 0.04);
    b.sym((s) => {
      b.cbox('A', 0.12, 0.44, 0.82, s * 0.28, 0.16, 0.86, 0.03, -0.22);
      b.cyl('K', 0.065, 0.065, 0.78, 7, s * 0.22, 0.08, 0.62, H * 0.78);
      b.gcyl('G', 2.3, 0.045, 0.045, 0.52, 6, s * 0.28, 0.28, 0.92, H * 0.8);
    });
    b.cyl('K', 0.26, 0.2, 0.28, 10, 0, 0.2, 1.1, 0.45);
    b.gball('R', 2.4, 0.18, 1, 0, 0.3, 1.12);
  } else {
    b.cbox('woodD', 0.42, 0.16, 0.96, 0, -0.08, 0.68, 0.04);
    b.sym((s) => {
      b.cyl('wood', 0.07, 0.085, 0.72, 8, s * 0.24, 0.22, 0.86, -0.35, 0, s * -0.18);
      b.torus('L', 0.085, 0.02, s * 0.28, 0.52, 0.98, 0, H, 0, 8);
      b.cyl('butter', 0.026, 0.026, 0.52, 5, s * 0.18, 0.36, 1.06, H * 0.75, s * 0.32, 0);
    });
    b.ball('leaf', 0.28, 1, 0, 0.26, 1.12, 1.05, 0.95, 1.25);
    for (let i = 0; i < 4; i++) b.torus('woodD', 0.275, 0.02, 0, 0.26, 1.12, 0, (i / 4) * Math.PI, 0, 10);
    b.ball('tomato', 0.12, 0, 0, 0.52, 1.14, 1.2, 0.45, 0.8);
  }
  return { group: b.build(mat), muzzle: [0, 0.34, 1.34] };
}

export const BUILDERS = {
  ...ANIMAL,
  w_auto, w_needle, w_burst, w_flak, w_flame, w_grenade, w_cannon, w_blade, w_lance, w_chain, w_laser, w_tesla, w_micro, w_plasma, w_rail,
  w_grater, w_pop, w_rocket, w_chili, w_egg, w_whisk, w_honey, w_pea, w_hive,
  b_none, b_missile, b_swarm, b_mortar, b_repair, b_boost, b_shield, b_drone, b_wing, b_pulse, b_armor, b_arty, b_medic, b_cool,
  b_ventburst, b_over, b_mines,
  w_gravy, w_boomer, w_skewer, w_fizz, w_fondue, b_sentry, b_field, b_ring,
  w_gumball, w_vortex, w_popcandy, w_straw, b_blink, b_picnic, b_barrage,
  w_wok, w_fortune, w_meatball, w_snow, w_tender, w_lash, w_slicer, w_salsa, w_dimsum, w_melon, b_cutout, b_jelly, b_timer,
};

Object.assign(BUILDERS, SPECIES_BUILDERS, NEW_WEAPON_BUILDERS, EXOTIC_WEAPON_BUILDERS, NEW_BACK_BUILDERS, EXOTIC_HEAD_BUILDERS, WMOD_BUILDERS);

// Back units that were modelled as a mirrored pair are built as one unit: fit two if you want two.
for (const id of ['b_missile', 'b_swarm', 'b_repair', 'b_boost', 'b_over', 'b_ventburst', 'b_medic']) {
  const f = BUILDERS[id];
  if (f) BUILDERS[id] = (pal, mat) => { setSymOne(true); try { return f(pal, mat); } finally { setSymOne(false); } };
}

// Fittings per weapon: stock, feed, sight, muzzle device and one extra, chosen for what each weapon is and where its body leaves room.
// Bulky bodies (pots, hives, launch boxes) take a tall rear sight post and no side canister, so nothing is buried.
const FIT = {
  w_auto: 'wood mag iron brake sling', w_needle: 'skel clip scope ring bipod', w_burst: 'wood mag dot brake tag', w_flak: 'pad drum ring crown heat', w_flame: 'tank hose none flash guard',
  w_grenade: 'wood drum ladder ring sling', w_cannon: 'pad belt iron brake heat', w_blade: 'pommel none none none charm', w_lance: 'pommel none none none guard', w_chain: 'skel belt none none heat',
  w_laser: 'coil cells scope ring tag', w_tesla: 'coil cells none crown guard', w_micro: 'pad none post none tag', w_plasma: 'tank cells dot none guard', w_rail: 'skel cells scope crown bipod',
  w_grater: 'wood none none none guard', w_pop: 'wood jar ring flash charm', w_rocket: 'pad none ladder flash sling', w_chili: 'tank hose iron flash charm', w_egg: 'wood jar ladder ring charm',
  w_whisk: 'pommel none none none charm', w_honey: 'tank hose none ring charm', w_pea: 'skel jar scope ring bipod', w_hive: 'pad none post none tag', w_gravy: 'tank hose none none guard',
  w_boomer: 'wood none ring none sling', w_skewer: 'skel clip iron none bayonet', w_fizz: 'tank jar dot ring charm', w_fondue: 'pad hose post none guard', w_gumball: 'pad none post none charm',
  w_vortex: 'coil cells ring none guard', w_popcandy: 'wood drum dot flash tag', w_straw: 'skel jar scope none bipod', w_wok: 'pad hose post none guard', w_fortune: 'wood clip iron ring charm',
  w_meatball: 'pad drum post none sling', w_snow: 'tank none post ring charm', w_curry: 'tank hose dot flash guard', w_cracker: 'wood drum ladder crown tag', w_cleaver: 'pommel none none none charm',
  w_kernel: 'skel belt iron brake heat', w_syrup: 'tank jar none ring charm', w_kimchi: 'wood jar ring flash sling', w_sour: 'coil cells dot ring tag', w_iceberg: 'skel cells scope crown bipod',
  w_poke: 'pommel none none none guard', w_omakase: 'skel clip scope ring bayonet',
  w_tender: 'pommel none none none guard', w_lash: 'coil none none none charm', w_slicer: 'pommel none none none charm',
  w_salsa: 'wood none dot none charm', w_dimsum: 'pad none post none tag', w_melon: 'pad none post none sling',
  w_canister: 'wood none dot none guard', w_bunker: 'pad none scope none sling', w_siegegun: 'pad none iron none heat',
  w_taro: 'tank none dot none charm', w_custard: 'coil cells ring none charm', w_taffy: 'coil none dot none tag',
  w_gelato: 'tank hose none none charm', w_torch: 'tank hose iron none guard',
  w_pocky: 'pad none post none tag', w_torpedo: 'pad none ladder none sling',
  w_prism: 'coil cells scope none charm', w_brule: 'tank hose dot none guard',
  w_pinball: 'wood none ring none tag', w_gauss: 'skel cells scope none bipod',
  w_magnum: 'wood none iron none charm', w_cutter: 'wood none none none guard',
  w_clacker: 'coil none dot none charm', w_onionring: 'wood none none none sling',
  w_yoyo: 'pommel none none none charm', w_snowball: 'pad none none none charm',
  w_puck: 'wood none ring none guard', w_tripwire: 'pad none post none tag',
  w_kettle: 'pad none post none charm', w_ribbon: 'skel cells scope none charm',
  w_spool: 'tank hose none none charm', w_mole: 'pad none iron none sling',
};
function fitWeapon(id, W, b) {
  const [st, fd, si, mk, ex] = (FIT[id] || 'wood jar iron ring tag').split(' ');
  const war = hz(), mz = W.muzzle[2], my = W.muzzle[1] || 0;
  const wood = war ? 'K' : 'wood', woodD = war ? 'M' : 'woodD', cream = war ? 'L' : 'cream', red = war ? 'B' : 'tomato', gold = war ? 'L' : 'butter';
  if (!war) { // the market carries kitchen things: handles, hoppers, funnels, spouts and spoons, never stocks, magazines or sights
    switch (st) {
      case 'wood': b.cyl('wood', 0.075, 0.085, 0.5, 8, 0, 0, -0.34, H); b.ball('woodD', 0.1, 0, 0, 0, -0.6); b.torus('cream', 0.07, 0.018, 0, -0.1, -0.62, 0, H, 0, 8); break; // a rolling-pin handle with a hanging loop
      case 'skel': b.cyl('wood', 0.06, 0.06, 0.3, 6, 0, 0, -0.24, H); for (let i = 0; i < 3; i++) b.torus('L', 0.13, 0.014, 0, 0, -0.5, H, i * 1.05, 0, 8); break; // a whisk
      case 'pad': b.rbox('tomato', 0.26, 0.24, 0.22, 0, 0, -0.2, 0.09); b.rbox('cream', 0.28, 0.08, 0.24, 0, -0.1, -0.2, 0.03); break; // an oven mitt
      case 'tank': b.cyl('cream', 0.14, 0.12, 0.4, 8, 0, 0, -0.34, H); b.cone('tomato', 0.1, 0.16, 8, 0, 0, -0.6, -H); b.torus('butter', 0.145, 0.02, 0, 0, -0.3, 0, 0, 0, 8); break; // a squeeze bottle
      case 'coil': b.cyl('wood', 0.05, 0.05, 0.44, 6, 0, 0, -0.34, H); for (let i = 0; i < 4; i++) b.torus('butter', 0.1 - i * 0.012, 0.03, 0, 0, -0.46 - i * 0.05, 0, 0, 0, 8); break; // a honey dipper
      case 'pommel': b.cyl('wood', 0.06, 0.06, 0.3, 6, 0, 0, -0.2, H); b.ball('butter', 0.1, 0, 0, 0, -0.38); for (let i = 0; i < 3; i++) b.torus('tomato', 0.065, 0.012, 0, 0, -0.12 - i * 0.07, 0, 0, 0, 6); break;
    }
    switch (fd) {
      case 'mag': b.cyl('cream', 0.1, 0.12, 0.26, 8, 0, -0.3, 0.42); b.ball('L', 0.11, 0, 0, -0.44, 0.42, 1, 0.5, 1); for (let i = 0; i < 3; i++) b.box('K', 0.02, 0.02, 0.02, (i - 1) * 0.05, -0.5, 0.42); break; // a salt shaker
      case 'drum': b.cyl('cream', 0.2, 0.2, 0.14, 10, 0, -0.34, 0.44, 0, 0, H); b.torus('tomato', 0.2, 0.02, 0, -0.34, 0.44, 0, H, 0, 10); b.ball('butter', 0.05, 0, 0.09, -0.34, 0.44); break; // a biscuit tin
      case 'belt': b.cone('cream', 0.2, 0.26, 8, -0.24, 0.2, 0.3, Math.PI); b.torus('tomato', 0.2, 0.022, -0.24, 0.33, 0.3, H, 0, 0, 10); b.cyl('cream', 0.05, 0.05, 0.14, 6, -0.24, 0.02, 0.3); break; // a hopper funnel
      case 'jar': b.cyl('cream', 0.11, 0.11, 0.24, 8, -0.27, -0.08, 0.3); b.cyl('tomato', 0.12, 0.12, 0.05, 8, -0.27, 0.06, 0.3); b.box('tomato', 0.02, 0.1, 0.1, -0.385, -0.08, 0.3); break;
      case 'hose': b.cyl('cream', 0.035, 0.035, 0.5, 5, 0.14, -0.16, 0.1, H * 0.8); b.cone('cream', 0.09, 0.2, 6, 0.14, -0.08, 0.4, H); break; // a piping bag
      case 'cells': for (let i = 0; i < 3; i++) { b.cyl([0xff8a5a, 0x8dd06a, 0xffd84a][i], 0.05, 0.05, 0.14, 6, 0.17, 0, 0.2 + i * 0.16); b.cyl('wood', 0.055, 0.055, 0.03, 6, 0.17, 0.08, 0.2 + i * 0.16); } break; // spice jars
      case 'clip': for (let i = 0; i < 4; i++) b.box('wood', 0.03, 0.12, 0.04, 0.06, 0.25, 0.16 + i * 0.07); break; // clothes pegs
    }
    switch (si) {
      case 'iron': b.cyl('cream', 0.02, 0.02, 0.36, 5, 0, 0.26, 0.3, H); b.ball('tomato', 0.04, 0, 0, 0.26, 0.1); break; // a thermometer
      case 'scope': b.cyl('cream', 0.1, 0.1, 0.08, 10, 0, 0.3, 0.3, 0, 0, H); b.box('tomato', 0.1, 0.02, 0.02, 0.03, 0.32, 0.3, 0, 0, 0.6); b.ball('butter', 0.03, 0, 0, 0.42, 0.3); break; // a kitchen timer
      case 'ring': b.torus('cream', 0.09, 0.02, 0, 0.33, 0.4, 0, 0, 0, 8); b.box('wood', 0.02, 0.1, 0.02, 0, 0.22, 0.4); break; // a biscuit cutter
      case 'dot': b.ball('cream', 0.07, 0, 0, 0.27, 0.3, 1, 1.2, 1); b.ball('tomato', 0.03, 0, 0, 0.36, 0.3); break; // an egg timer
      case 'ladder': b.box('L', 0.02, 0.3, 0.02, 0, 0.34, 0.4); for (let i = -1; i <= 1; i++) b.box('L', 0.02, 0.12, 0.02, i * 0.04, 0.52, 0.4); break; // a fork
      case 'post': b.cyl('wood', 0.025, 0.025, 0.6, 5, 0.14, 0.3, -0.12); b.ball('wood', 0.09, 0, 0.14, 0.66, -0.12, 1, 1.3, 0.5); break; // a wooden spoon
    }
    if (mz < 2.6) switch (mk) {
      case 'ring': b.torus('cream', 0.14, 0.03, 0, my, mz - 0.08, 0, 0, 0, 8); break;
      case 'brake': for (let i = 0; i < 6; i++) b.box('cream', 0.04, 0.04, 0.18, Math.cos(i * 1.05) * 0.1, my + Math.sin(i * 1.05) * 0.1, mz - 0.08); break; // a star piping tip
      case 'flash': b.cone('cream', 0.18, 0.22, 8, 0, my, mz - 0.08, -H); b.torus('tomato', 0.18, 0.02, 0, my, mz + 0.02, 0, 0, 0, 8); break; // a funnel
      case 'crown': for (let i = 0; i < 4; i++) b.torus('L', 0.1, 0.012, 0, my, mz - 0.1, H, i * 0.78, 0, 8); break; // whisk wires
    }
    switch (ex) {
      case 'bipod': b.torus('wood', 0.09, 0.02, 0, my - 0.2, Math.min(mz * 0.6, 1.2), 0, H, 0, 8); break; // a hanging ring
      case 'bayonet': b.ball('leaf', 0.07, 0, 0, my + 0.14, Math.min(mz, 2.4) - 0.2, 1.6, 0.4, 1); b.ball('leaf', 0.05, 0, 0.06, my + 0.16, Math.min(mz, 2.4) - 0.26, 1.4, 0.4, 1); break; // a sprig of parsley
      case 'sling': b.torus('cream', 0.34, 0.02, 0.15, -0.22, 0.1, 0, H, 0, 10); break;
      case 'tag': b.box('cream', 0.14, 0.1, 0.02, 0.17, 0.02, 0.24); b.box('tomato', 0.06, 0.04, 0.025, 0.17, 0.02, 0.24); break;
      case 'heat': if (mz > 1.2) for (let i = 0; i < 4; i++) b.torus('wood', 0.1, 0.02, 0, my, 0.8 + i * ((Math.min(mz, 2.4) - 1.0) / 4), 0, 0, 0, 8); break;
      case 'charm': b.cyl('cream', 0.008, 0.008, 0.2, 3, 0.12, -0.24, -0.1); b.ball('tomato', 0.07, 0, 0.12, -0.36, -0.1); b.ball('leaf', 0.04, 0, 0.14, -0.3, -0.1, 1.6, 0.5, 1); break;
      case 'guard': b.torus('cream', 0.2, 0.025, 0, -0.1, 0.14, 0, H, 0, 8); break;
    }
    return;
  }
  if (st !== 'pommel') { b.cbox(wood, 0.1, 0.26, 0.12, 0, -0.27, 0.12, 0.02, 0.25); b.torus('K', 0.08, 0.018, 0, -0.2, 0.26, 0, H, 0, 6); b.box('L', 0.03, 0.08, 0.03, 0, -0.2, 0.25); }
  switch (st) {
    case 'wood': b.cbox(woodD, 0.2, 0.2, 0.26, 0, 0, -0.2, 0.04); b.cbox(woodD, 0.16, 0.3, 0.3, 0, -0.08, -0.46, 0.05, 0.2); b.box('L', 0.18, 0.32, 0.04, 0, -0.1, -0.62, 0.2); bolts(b, [[0.11, 0.05, -0.2], [-0.11, 0.05, -0.2]]); break;
    case 'skel': b.box('K', 0.05, 0.05, 0.5, 0, 0.08, -0.32); b.box('K', 0.05, 0.05, 0.5, 0, -0.12, -0.32); b.cbox('L', 0.1, 0.3, 0.06, 0, -0.02, -0.58, 0.02); b.cbox('M', 0.16, 0.16, 0.12, 0, -0.02, -0.14, 0.03); break;
    case 'pad': b.cbox(woodD, 0.22, 0.22, 0.16, 0, 0, -0.16, 0.05); b.ball(red, 0.12, 0, 0, 0, -0.26, 1, 1, 0.5); break;
    case 'tank': b.cyl(cream, 0.14, 0.14, 0.4, 8, 0, 0, -0.34, H); b.cyl(red, 0.15, 0.15, 0.06, 8, 0, 0, -0.2, H); b.gcyl('G', 1.6, 0.145, 0.145, 0.04, 8, 0, 0, -0.44, H); b.ball('K', 0.06, 0, 0, 0, -0.56); break;
    case 'coil': b.cyl('K', 0.07, 0.07, 0.44, 6, 0, 0, -0.34, H); for (let i = 0; i < 4; i++) b.torus(gold, 0.11, 0.025, 0, 0, -0.2 - i * 0.09, 0, 0, 0, 8); b.gball('G', 2, 0.07, 0, 0, 0, -0.6); break;
    case 'pommel': b.cyl(wood, 0.06, 0.06, 0.3, 6, 0, 0, -0.2, H); b.ball(gold, 0.1, 0, 0, 0, -0.38); b.cbox('L', 0.5, 0.08, 0.08, 0, 0, -0.02, 0.02); for (let i = 0; i < 3; i++) b.torus(red, 0.065, 0.012, 0, 0, -0.12 - i * 0.07, 0, 0, 0, 6); break;
  }
  switch (fd) {
    case 'mag': b.cbox(red, 0.1, 0.34, 0.18, 0, -0.34, 0.42, 0.02, -0.15); b.box('L', 0.11, 0.04, 0.19, 0, -0.5, 0.4, -0.15); break;
    case 'drum': b.cyl(war ? 'B' : cream, 0.2, 0.2, 0.14, 10, 0, -0.34, 0.44, 0, 0, H); b.cyl('K', 0.06, 0.06, 0.16, 6, 0, -0.34, 0.44, 0, 0, H); b.torus(red, 0.2, 0.02, 0, -0.34, 0.44, 0, H, 0, 10); break;
    case 'belt': b.cbox('B', 0.16, 0.26, 0.3, -0.27, -0.08, 0.3, 0.03); b.gbox('G', 1.8, 0.03, 0.16, 0.05, -0.36, -0.08, 0.3); for (let i = 0; i < 4; i++) b.box(gold, 0.07, 0.05, 0.06, -0.24 + i * 0.03, 0.08 + i * 0.045, 0.3); break;
    case 'jar': b.cyl(cream, 0.11, 0.11, 0.24, 8, -0.27, -0.08, 0.3); b.cyl(red, 0.12, 0.12, 0.05, 8, -0.27, 0.06, 0.3); b.box(red, 0.02, 0.1, 0.1, -0.385, -0.08, 0.3); break;
    case 'hose': b.cyl('K', 0.03, 0.03, 0.5, 5, 0.14, -0.16, 0.1, H * 0.8); b.torus('K', 0.1, 0.03, 0.14, -0.2, -0.2, 0, H, 0, 6); b.box('L', 0.07, 0.07, 0.07, 0.14, -0.1, 0.34); break;
    case 'cells': b.box('K', 0.03, 0.16, 0.5, 0.15, 0, 0.36); for (let i = 0; i < 3; i++) b.gbox('G', 1.8, 0.05, 0.12, 0.1, 0.17, 0, 0.2 + i * 0.16); break;
    case 'clip': for (let i = 0; i < 4; i++) b.cyl(gold, 0.03, 0.03, 0.12, 5, 0.06, 0.25, 0.16 + i * 0.07); b.box('K', 0.03, 0.03, 0.3, 0.06, 0.2, 0.26); break;
  }
  switch (si) {
    case 'iron': b.box('K', 0.04, 0.1, 0.04, 0, 0.24, 0.1); b.box('K', 0.04, 0.12, 0.04, 0, 0.25, 0.5); b.box('L', 0.1, 0.03, 0.03, 0, 0.3, 0.1); break;
    case 'scope': b.tube('K', 0.055, 0.5, 6, 0, 0.3, 0.1); b.tube('K', 0.075, 0.08, 6, 0, 0.3, 0.06); b.tube('K', 0.075, 0.08, 6, 0, 0.3, 0.54); b.gtube('G', 2, 0.04, 0.02, 6, 0, 0.3, 0.61); b.box('K', 0.04, 0.08, 0.06, 0, 0.21, 0.22); b.box('K', 0.04, 0.08, 0.06, 0, 0.21, 0.44); break;
    case 'ring': b.torus('K', 0.09, 0.018, 0, 0.33, 0.4, 0, 0, 0, 8); b.box('K', 0.02, 0.1, 0.02, 0, 0.22, 0.4); b.gbox('G', 2, 0.025, 0.025, 0.02, 0, 0.33, 0.4); break;
    case 'dot': b.cbox('K', 0.08, 0.1, 0.14, 0, 0.25, 0.3, 0.02); b.gbox('G', 2.2, 0.05, 0.05, 0.02, 0, 0.26, 0.38); break;
    case 'ladder': b.sym((s) => b.box('L', 0.03, 0.3, 0.03, s * 0.06, 0.34, 0.4)); for (let i = 0; i < 3; i++) b.box('L', 0.12, 0.02, 0.02, 0, 0.26 + i * 0.09, 0.4); break;
    case 'post': b.cyl('K', 0.03, 0.03, 0.7, 5, 0.14, 0.3, -0.12); b.cbox('K', 0.12, 0.1, 0.16, 0.14, 0.68, -0.08, 0.02); b.gbox('G', 2.2, 0.08, 0.06, 0.02, 0.14, 0.68, 0.01); break;
  }
  if (mz < 2.6) switch (mk) {
    case 'ring': b.torus('L', 0.13, 0.03, 0, my, mz - 0.06, 0, 0, 0, 8); if (!war) b.torus('cream', 0.15, 0.02, 0, my, mz - 0.14, 0, 0, 0, 8); break;
    case 'brake': b.torus('L', 0.13, 0.03, 0, my, mz - 0.06, 0, 0, 0, 8); for (let i = 0; i < 3; i++) b.box('K', 0.3, 0.03, 0.03, 0, my, mz - 0.16 - i * 0.07, 0, 0, i * 1.05); break;
    case 'flash': b.cone('L', 0.17, 0.2, 6, 0, my, mz - 0.08, -H); b.torus(red, 0.17, 0.02, 0, my, mz + 0.01, 0, 0, 0, 8); break;
    case 'crown': for (let i = 0; i < 4; i++) b.box('L', 0.03, 0.03, 0.22, Math.cos(i * H + 0.78) * 0.11, my + Math.sin(i * H + 0.78) * 0.11, mz - 0.08); b.torus('K', 0.12, 0.02, 0, my, mz - 0.18, 0, 0, 0, 8); break;
  }
  switch (ex) {
    case 'bipod': b.sym((s) => { b.cyl('K', 0.02, 0.02, 0.4, 4, s * 0.1, my - 0.3, Math.min(mz * 0.6, 1.2), 0, 0, s * 0.4); b.box('L', 0.06, 0.03, 0.06, s * 0.18, my - 0.5, Math.min(mz * 0.6, 1.2)); }); break;
    case 'bayonet': b.cone('L', 0.04, 0.34, 4, 0, my - 0.12, Math.min(mz, 2.4) + 0.06, H); b.box('K', 0.06, 0.06, 0.1, 0, my - 0.12, Math.min(mz, 2.4) - 0.14); break;
    case 'sling': b.torus(cream, 0.34, 0.02, 0.15, -0.22, 0.1, 0, H, 0, 10); break;
    case 'tag': b.box(war ? 'W' : 'cream', 0.14, 0.1, 0.02, 0.17, 0.02, 0.24); if (!war) b.box('tomato', 0.06, 0.04, 0.025, 0.17, 0.02, 0.24); break;
    case 'heat': if (mz > 1.2) for (let i = 0; i < 4; i++) b.torus('K', 0.1, 0.02, 0, my, 0.8 + i * ((Math.min(mz, 2.4) - 1.0) / 4), 0, 0, 0, 8); break;
    case 'charm': if (war) { b.box('L', 0.07, 0.1, 0.015, 0.13, -0.32, -0.1); b.cyl('K', 0.008, 0.008, 0.16, 3, 0.13, -0.2, -0.1); } else { b.cyl('cream', 0.008, 0.008, 0.2, 3, 0.12, -0.24, -0.1); b.ball(red, 0.07, 0, 0.12, -0.36, -0.1); b.ball('leaf', 0.04, 0, 0.14, -0.3, -0.1, 1.6, 0.5, 1); } break;
    case 'guard': b.torus('L', 0.2, 0.025, 0, -0.1, 0.14, 0, H, 0, 8); break;
  }
}
// One outline family per weapon kind, so a flame weapon, a lobber, a launcher and a beam read apart at a glance even when
// the bodies behind them are similar. Everything hangs off the barrel line and stops at the muzzle: the firing point does not move.
// Weapons whose own model already is the outline (a gumball machine, a wok, a boomerang) are left alone.
const KIND_SKIP = new Set(['w_gumball', 'w_boomer', 'w_hive', 'w_micro', 'w_meatball', 'w_fondue', 'w_wok', 'w_snow', 'w_gravy', 'w_popcandy', 'w_grater', 'w_tesla', 'w_chain', 'w_salsa', 'w_dimsum', 'w_melon', 'w_canister', 'w_bunker', 'w_siegegun', 'w_taro', 'w_custard', 'w_taffy', 'w_gelato', 'w_torch', 'w_pocky', 'w_torpedo', 'w_prism', 'w_brule', 'w_pinball', 'w_gauss', 'w_magnum', 'w_cutter', 'w_clacker', 'w_onionring', 'w_yoyo', 'w_snowball', 'w_puck', 'w_tripwire', 'w_kettle', 'w_ribbon', 'w_spool', 'w_mole']);
// Weapons whose shot kind changed (prt-weapons) keep the dressing their model always had, so the kebab skewer, the cracker, the
// ice pick and the knife are not dressed as a rail or a missile pod (the cheese wheel is left alone above).
/** @type {Record<string, HP.WeaponKind>} */
const LOOK_KIND = { w_skewer: 'bullet', w_cracker: 'bullet', w_iceberg: 'bullet', w_omakase: 'bullet' };
function kindShape(id, W, b) {
  const p0 = PARTS[id], d0 = p0?.kind === 'weapon' ? p0 : null, d = d0 && LOOK_KIND[id] ? { ...d0, wk: LOOK_KIND[id] } : d0; if (!d || !d.wk || d.wk === 'blade' || KIND_SKIP.has(id)) return;
  const war = hz(), mz = W.muzzle[2], y = W.muzzle[1] || 0, x = W.muzzle[0] || 0;
  let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  const v = h % 3, body = war ? 'M' : 'cream', dark = war ? 'K' : 'woodD', hi = war ? 'L' : 'butter', red = war ? 'B' : 'tomato';
  const glow = (k, r, gx, gy, gz) => b.gball('G', k, r, 0, gx, gy, gz);
  switch (d.wk) {
    case 'flame': { // a tank slung under, a flared nozzle and a pilot light
      b.cyl(red, 0.15, 0.15, 0.5 + v * 0.06, 9, x, y - 0.3, mz * 0.42, H); b.ball(red, 0.15, 0, x, y - 0.3, mz * 0.42 + 0.26 + v * 0.03); b.ball(red, 0.15, 0, x, y - 0.3, mz * 0.42 - 0.26 - v * 0.03);
      b.torus(hi, 0.155, 0.02, x, y - 0.3, mz * 0.42, 0, 0, 0, 9); b.cyl(dark, 0.025, 0.025, 0.3, 5, x, y - 0.16, mz * 0.6, 0.5);
      b.cone(dark, 0.2 + v * 0.03, 0.34, 9, x, y, mz - 0.17, -H); b.torus(hi, 0.2 + v * 0.03, 0.025, x, y, mz - 0.01, 0, 0, 0, 9);
      glow(2.4, 0.05, x, y - 0.14, mz - 0.04); break; }
    case 'lob': { // an open cup tipped skyward: a mortar, not a gun
      const r = 0.24 + v * 0.03;
      b.cyl(body, r, r * 0.8, 0.5, 10, x, y + 0.2, mz - 0.22, 0.75); b.torus(red, r, 0.035, x, y + 0.37, mz - 0.06, 0.75 - H, 0, 0, 10);
      b.cyl(dark, r * 0.8, r * 0.8, 0.04, 10, x, y + 0.36, mz - 0.07, 0.75);
      b.box(dark, 0.05, 0.3, 0.05, x - 0.2, y - 0.1, mz - 0.3, 0.5); b.box(dark, 0.05, 0.3, 0.05, x + 0.2, y - 0.1, mz - 0.3, 0.5); break; }
    case 'shell': { // a short fat barrel with a heavy muzzle collar
      b.cyl(body, 0.2, 0.22, 0.5, 10, x, y, mz - 0.3, H); b.cyl(dark, 0.26, 0.26, 0.12, 10, x, y, mz - 0.05, H); b.cyl(dark, 0.24, 0.24, 0.08, 10, x, y, mz - 0.5, H);
      for (let i = 0; i < 4; i++) b.box(hi, 0.05, 0.05, 0.3, x + Math.cos(i * H + 0.78) * 0.22, y + Math.sin(i * H + 0.78) * 0.22, mz - 0.28); break; }
    case 'missile': { // a boxed pod of tubes with fins behind it
      const w = 0.42 + v * 0.05;
      b.cbox(body, w, 0.36, 0.56, x, y + 0.04, mz - 0.3, 0.04); b.box(red, w + 0.02, 0.06, 0.58, x, y + 0.2, mz - 0.3);
      for (const [ox, oy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { b.cyl(dark, 0.075, 0.075, 0.06, 7, x + ox * w * 0.24, y + 0.04 + oy * 0.09, mz - 0.01, H); }
      for (const sx of [-1, 1]) b.box(hi, 0.03, 0.26, 0.22, x + sx * (w / 2 + 0.02), y + 0.04, mz - 0.62, 0.5); break; }
    case 'laser': { // a ray gun: three broad focusing discs stepping down to a lit tip, a glowing core showing between them.
      // (The first version was thin lens rings a hand wide: at game zoom a beam weapon was a stick like any other.)
      const r0 = 0.27 + v * 0.02;
      for (let i = 0; i < 3; i++) { const r = r0 - i * 0.065, z = mz - 0.62 + i * 0.22; b.cyl(i === 1 ? body : hi, r, r, 0.045, 12, x, y, z, H); b.cyl(dark, r * 0.6, r * 0.6, 0.07, 10, x, y, z, H); }
      b.gcyl('G', 2.2, 0.075, 0.075, 0.5, 8, x, y, mz - 0.4, H);
      b.cyl(dark, 0.04, 0.05, 0.2, 7, x, y, mz - 0.1, H);
      glow(3.0, 0.085, x, y, mz - 0.02); break; }
    case 'plasma': { // a caged orb: a big glowing chamber in the barrel held by two crossed hoops between heavy collars
      const cz = mz * 0.58, r = 0.26 + v * 0.02;
      glow(2.6, r, x, y + 0.02, cz);
      b.torus(dark, r + 0.035, 0.04, x, y + 0.02, cz, H, 0, 0, 12); b.torus(dark, r + 0.035, 0.04, x, y + 0.02, cz, 0, H, 0, 12);
      for (const s of [-1, 1]) { b.cyl(dark, 0.2, 0.2, 0.07, 10, x, y + 0.02, cz + s * (r + 0.01), H); b.torus(hi, 0.2, 0.028, x, y + 0.02, cz + s * (r + 0.05), 0, 0, 0, 10); }
      b.cone(body, 0.17, 0.26, 8, x, y, mz - 0.13, H); break; }
    case 'rail': { // two flat rails with daylight between them
      const L = 0.9 + v * 0.1;
      for (const sy of [-1, 1]) { b.box(body, 0.1, 0.05, L, x, y + sy * 0.11, mz - L / 2); b.box(hi, 0.12, 0.02, L * 0.9, x, y + sy * 0.145, mz - L / 2); }
      for (let i = 0; i < 3; i++) b.box(dark, 0.14, 0.3, 0.05, x, y, mz - 0.14 - i * L * 0.36);
      if (war) b.gbox('G', 1.8, 0.03, 0.03, L * 0.8, x, y, mz - L / 2); break; }
    case 'bullet': { // guns stay guns, but the business end says which sort
      if ((d.pellets || 1) > 1) { b.cone(dark, 0.24, 0.34, 9, x, y, mz - 0.17, -H); b.torus(hi, 0.24, 0.03, x, y, mz - 0.01, 0, 0, 0, 9); } // a scatter bell
      else if (d.rate >= 10) { for (let i = 0; i < 3; i++) b.cyl(dark, 0.035, 0.035, 0.6, 5, x + Math.cos(i * 2.094) * 0.09, y + Math.sin(i * 2.094) * 0.09, mz - 0.3, H); b.cyl(hi, 0.15, 0.15, 0.04, 9, x, y, mz - 0.04, H); b.cyl(hi, 0.15, 0.15, 0.04, 9, x, y, mz - 0.56, H); } // a cluster of thin barrels
      else if (d.burst) { for (let i = -1; i <= 1; i++) b.cyl(dark, 0.05, 0.05, 0.44, 6, x, y + i * 0.11, mz - 0.22, H); b.box(body, 0.14, 0.38, 0.08, x, y, mz - 0.44); } // three stacked barrels
      else if (d.range >= 34) { b.cyl(dark, 0.04, 0.05, 0.6, 6, x, y, mz - 0.3, H); b.torus(hi, 0.11, 0.022, x, y + 0.2, mz * 0.45, 0, 0, 0, 9); b.cyl(dark, 0.07, 0.07, 0.4, 7, x, y + 0.2, mz * 0.45, H); b.box(dark, 0.03, 0.3, 0.03, x - 0.1, y - 0.18, mz - 0.2, 0, 0, 0.4); b.box(dark, 0.03, 0.3, 0.03, x + 0.1, y - 0.18, mz - 0.2, 0, 0, -0.4); } // a long thin barrel, a glass and a bipod
      else { for (let i = 0; i < 3; i++) b.torus(i === 1 ? hi : dark, 0.12, 0.024, x, y, mz - 0.1 - i * 0.12, 0, 0, 0, 9); } // a ringed muzzle brake
      break; }
  }
}
// A part build a piece per step, for a frame made a stage at a time (game/framepool.js): the same build as BUILDERS[id], which
// runs these same steps straight through. Only while BUILDERS[id] is still that wrapper; anything wrapped round it later is
// called whole instead. The caller sets any module-wide build settings (DETAIL.lite) again for each step.
const STEPS = new Map(); // id -> [the BUILDERS wrapper, its steps]
const runSteps = (it) => { for (;;) { const r = it.next(); if (r.done) return r.value; } };
export function* partSteps(id, pal, mat) { const s = STEPS.get(id); if (s && BUILDERS[id] === s[0]) return yield* s[1](pal, mat); return BUILDERS[id](pal, mat); }
for (const id of Object.keys(BUILDERS)) {
  if (!id.startsWith('w_')) continue;
  const f = BUILDERS[id];
  const steps = function* (pal, mat) { const W = f(pal, mat), b = nb(pal); yield; fitWeapon(id, W, b); yield; kindShape(id, W, b); yield; layerWeapon(id, W, b, FIT[id]); yield; W.group.add(b.build(mat)); return W; };
  BUILDERS[id] = (pal, mat) => runSteps(steps(pal, mat));
  STEPS.set(id, [BUILDERS[id], steps]);
}

// Back units that shared a model with another get their own piece: the swarm rack its drone roost, the repair pot its ladle arm, the overcharger its gauge.
const BACK_EXTRA = {
  b_swarm: (b) => { b.sym((s) => b.cbox('B', 0.05, 0.5, 0.6, s * 0.36, 0.96, -0.36, 0.02, -0.45)); b.cyl('L', 0.02, 0.02, 0.5, 4, 0, 1.6, -0.6); b.gball(hz() ? 'R' : 'butter', 2.2, 0.06, 0, 0, 1.86, -0.6); for (let i = 0; i < 3; i++) { const x = (i - 1) * 0.2; b.ball(hz() ? 'K' : 'butter', 0.07, 0, x, 1.5, -0.5 - (i % 2) * 0.1, 1, 0.8, 1.3); b.sym((s) => b.box(hz() ? 'L' : 'cream', 0.1, 0.012, 0.06, x + s * 0.07, 1.55, -0.5 - (i % 2) * 0.1, 0, 0, s * 0.4)); } },
  b_repair: (b) => { b.cyl('L', 0.025, 0.025, 0.7, 5, 0.26, 1.3, -0.2, 0.5, 0, -0.3); b.ball(hz() ? 'L' : 'pot', 0.1, 0, 0.34, 1.6, -0.02, 1, 0.5, 1.2); b.cbox(hz() ? 'W' : 'cream', 0.3, 0.3, 0.04, -0.3, 0.9, -0.28, 0.02, 0, -0.5, 0); b.gbox('R', 1.8, 0.2, 0.06, 0.05, -0.3, 0.9, -0.27, 0, -0.5, 0); b.gbox('R', 1.8, 0.06, 0.2, 0.05, -0.3, 0.9, -0.27, 0, -0.5, 0); },
  b_over: (b) => { b.cyl(hz() ? 'L' : 'cream', 0.16, 0.16, 0.05, 10, 0.3, 1.1, -0.62, H); b.torus('K', 0.16, 0.02, 0.3, 1.1, -0.64, 0, 0, 0, 10); b.box('R', 0.02, 0.13, 0.02, 0.33, 1.14, -0.66, 0, 0, -0.7); b.sym((s) => { b.box(hz() ? 'G' : 'butter', 0.04, 0.3, 0.14, s * 0.3, 1.5, -0.4, 0, 0, s * 0.4); b.box(hz() ? 'G' : 'butter', 0.04, 0.24, 0.12, s * 0.38, 1.3, -0.4, 0, 0, s * -0.4); }); },
  b_mortar: (b) => { for (let i = 0; i < 3; i++) b.cyl(hz() ? 'B' : 'tomato', 0.07, 0.05, 0.2, 6, -0.36 + i * 0.04, 0.6, -0.1 - i * 0.16); b.cbox('M', 0.2, 0.06, 0.5, -0.34, 0.48, -0.24, 0.02); },
};
for (const id of Object.keys(BACK_EXTRA)) { const f = BUILDERS[id]; if (f) BUILDERS[id] = (pal, mat) => { const U = f(pal, mat), b = nb(pal); BACK_EXTRA[id](b); U.group.add(b.build(mat)); return U; }; }

// Leg fittings (walkers and surface-snapped vehicle trims) live in legs-polish.js.
for (const id of Object.keys(BUILDERS)) {
  if (!id.startsWith('legs_')) continue;
  const f = BUILDERS[id];
  const steps = function* (pal, mat) { const L = f(pal, mat); yield; try { fitLegPart(id, L, pal, mat); } catch (e) { report('legfit:' + id, e); } return L; };
  BUILDERS[id] = (pal, mat) => runSteps(steps(pal, mat));
  STEPS.set(id, [BUILDERS[id], steps]);
}

const _wmodBox = new THREE.Box3();
/**
 * Build and seat a 3D weapon-mod (`ml` / `mr`) onto `W.group`'s measured outer receiver rail.
 * @param {any} W
 * @param {string | undefined} mid
 * @param {number} side
 * @param {any} wPal
 * @param {(id: string, fb?: any) => any} slotPal
 * @param {THREE.Material} mat
 */
export function attachWeaponMod(W, mid, side, wPal, slotPal, mat) {
  if (!W || !W.group) return;
  if (!W._modSeat) {
    let mx = side * 0.22, my = 0.08, mz = 0.28;
    try {
      _wmodBox.makeEmpty();
      W.group.updateMatrixWorld(true);
      _wmodBox.setFromObject(W.group);
      if (!_wmodBox.isEmpty()) {
        const outX = side > 0 ? Math.max(0.08, _wmodBox.max.x) : Math.min(-0.08, _wmodBox.min.x);
        mx = Math.max(-0.36, Math.min(0.36, outX + side * 0.045));
        my = Math.max(0.04, Math.min(0.24, (_wmodBox.min.y + _wmodBox.max.y) * 0.5 + (_wmodBox.max.y - _wmodBox.min.y) * 0.18));
        const zSpan = Math.max(0.2, _wmodBox.max.z - _wmodBox.min.z);
        mz = Math.max(0.16, Math.min(0.46, Math.max(0, _wmodBox.min.z) + zSpan * 0.34));
      }
    } catch { /* fallback seat */ }
    W._modSeat = [mx, my, mz];
  }
  if (!mid || mid === 'm_none' || !BUILDERS[mid]) return;
  try {
    const [mx, my, mz] = W._modSeat;
    const MD = BUILDERS[mid](slotPal(mid, wPal), mat).group;
    MD.scale.setScalar(0.35);
    MD.position.set(mx, my, mz);
    MD.name = 'wmodMount';
    W.group.add(MD);
  } catch (e) { report('mech:wmodPlace', e); }
}
