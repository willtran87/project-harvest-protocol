// @ts-check
// Shoulder mounts: paired fittings on top of each pauldron (sl / sr).
// Market layer: oversized culinary garnishes and treats (Crème Brûlée, Garlic Bread, Ice Lolly, Nacho Shards,
// Cupcake Box, Juice Box, Wobbly Jelly). War layer: heavy tactical shoulder hardware (gimbal searchlight,
// reactive spall shield, shrouded turbine intake, breaker tusks, 4-cell micro-pod, twin aux cells, salvage beacon).
import { Builder } from '../gfx/build.js';
import { Theme } from '../core/theme.js';

const H = Math.PI / 2, TAU = Math.PI * 2;
const isWar = () => Theme.idx === 1;

// Tapered socket collar seated into the pauldron's upper surface so no mount ever floats on curved or winged arms.
function pedestal(b, war, s) {
  if (war) {
    b.cyl('K', 0.22, 0.19, 0.2, 10, 0, -0.02, 0);
    b.cbox('PD', 0.42, 0.08, 0.4, s * 0.04, 0.07, 0, 0.025);
    for (const dx of [-0.16, 0.16]) for (const dz of [-0.15, 0.15]) b.cyl('L', 0.026, 0.026, 0.03, 6, s * 0.04 + dx, 0.115, dz);
  } else {
    b.cyl('woodD', 0.22, 0.18, 0.2, 10, 0, -0.03, 0);
    b.cyl('wood', 0.26, 0.22, 0.06, 12, s * 0.03, 0.07, 0);
  }
}

function shLamp(b, war, s) {
  if (war) {
    // Gimballed armoured spotlight drum with glare hood, rear heatsink fins and compound optic lens
    b.cbox('K', 0.48, 0.08, 0.34, s * 0.06, 0.13, 0, 0.02);
    for (const dx of [-0.24, 0.24]) {
      b.cbox('PD', 0.07, 0.34, 0.14, s * 0.06 + dx, 0.3, 0, 0.02);
      b.cyl('L', 0.055, 0.055, 0.05, 8, s * 0.06 + dx + Math.sign(dx) * 0.04, 0.42, 0, 0, 0, H);
    }
    b.tube('P', 0.23, 0.42, 12, s * 0.06, 0.44, 0.0);
    b.torus('PD', 0.23, 0.032, s * 0.06, 0.44, 0.22, 0, 0, 0, 12);
    b.cbox('PD', 0.5, 0.07, 0.24, s * 0.06, 0.67, 0.2, 0.02, 0.12);
    b.gtube('G', 2.5, 0.2, 0.04, 12, s * 0.06, 0.44, 0.215);
    b.box('K', 0.4, 0.028, 0.03, s * 0.06, 0.44, 0.25);
    b.box('K', 0.028, 0.4, 0.03, s * 0.06, 0.44, 0.25);
    for (let i = -1; i <= 1; i++) b.box('L', 0.32, 0.035, 0.06, s * 0.06, 0.44 + i * 0.09, -0.22);
    b.box('W', 0.04, 0.12, 0.22, s * 0.06 + s * 0.24, 0.44, -0.02);
    return;
  }
  // Crème Brûlée: fluted porcelain ramekin tilted forward on a saucer, torched amber sugar crust, berry & wafer roll
  const cx = s * 0.07, tiltX = 0.2, tiltZ = s * -0.12;
  b.cyl('cream', 0.38, 0.26, 0.06, 14, cx, 0.11, 0.01, tiltX * 0.5, 0, tiltZ * 0.6);
  b.cyl('cream', 0.34, 0.28, 0.28, 14, cx, 0.27, 0.03, tiltX, 0, tiltZ);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    b.cyl('bun', 0.042, 0.036, 0.25, 5, cx + Math.cos(a) * 0.31, 0.27 - Math.sin(a) * 0.05, 0.03 + Math.sin(a) * 0.31, tiltX, 0, tiltZ);
  }
  b.torus('cream', 0.33, 0.032, cx + s * 0.015, 0.4, 0.06, H + tiltX, 0, tiltZ, 14);
  b.cyl('butter', 0.31, 0.31, 0.05, 12, cx + s * 0.015, 0.4, 0.06, tiltX, 0, tiltZ);
  b.ball('crust', 0.24, 1, cx + s * 0.02, 0.42, 0.07, 1.1, 0.22, 1.05);
  b.ball('syrup', 0.15, 1, cx - s * 0.04, 0.435, 0.1, 1.15, 0.18, 0.9);
  b.ball('cherry', 0.095, 1, cx - s * 0.03, 0.5, 0.05);
  for (const dir of [-1, 1]) b.ball('leaf', 0.07, 0, cx - s * 0.03 + dir * 0.09, 0.46, 0.08, 1.6, 0.35, 0.85);
  b.flex(0.25, true);
  b.cyl('cake', 0.042, 0.042, 0.34, 7, cx + s * 0.14, 0.54, -0.02, -0.22, 0, s * -0.42);
  b.cyl('syrup', 0.028, 0.028, 0.35, 6, cx + s * 0.14, 0.54, -0.02, -0.22, 0, s * -0.42);
  b.flex(0);
}

function shPlate(b, war, s) {
  if (war) {
    // Heavy two-tier reactive spall shield canted over the outer shoulder on twin gusset struts
    for (const dz of [-0.14, 0.14]) b.cyl('L', 0.042, 0.042, 0.34, 6, s * 0.12, 0.22, dz, 0, 0, s * -0.58);
    b.cbox('P', 0.13, 0.72, 0.84, s * 0.24, 0.42, 0.02, 0.04, 0, s * 0.12, s * -0.46);
    b.cbox('PD', 0.12, 0.26, 0.74, s * 0.35, 0.73, 0.02, 0.03, 0, s * 0.12, s * -0.16);
    for (const dz of [-0.2, 0.22]) b.cbox('PD', 0.07, 0.28, 0.32, s * 0.3, 0.42, dz, 0.02, 0, s * 0.12, s * -0.46);
    b.box('W', 0.04, 0.1, 0.72, s * 0.33, 0.24, 0.02, 0, s * 0.12, s * -0.46);
    for (const dy of [0.22, 0.58]) for (const dz of [-0.3, 0.32]) b.cyl('L', 0.03, 0.03, 0.05, 6, s * (dy > 0.4 ? 0.24 : 0.34), dy, dz, 0, 0, H);
    return;
  }
  // Garlic Bread: thick diagonal artisan baguette slice toasted & herb-buttered on both faces, strapped on as a shield
  for (const dz of [-0.13, 0.13]) b.cyl('wood', 0.042, 0.042, 0.3, 6, s * 0.1, 0.2, dz, 0, 0, s * -0.55);
  const rz = s * -0.48, ry = s * 0.14;
  b.rbox('crust', 0.17, 0.76, 0.86, s * 0.23, 0.43, 0.02, 0.09, 0, ry, rz);
  b.ball('crust', 0.24, 1, s * 0.37, 0.7, 0.02, 0.46, 0.65, 1.45);
  b.rbox('toast', 0.2, 0.62, 0.72, s * 0.23, 0.42, 0.02, 0.05, 0, ry, rz);
  b.rbox('butter', 0.22, 0.46, 0.54, s * 0.23, 0.41, 0.02, 0.035, 0, ry, rz);
  for (const face of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const dz = -0.18 + (i % 3) * 0.18, dy = 0.31 + ((i / 3) | 0) * 0.19;
      b.ball('leaf', 0.038, 0, s * (0.23 + face * 0.1 - (dy - 0.41) * 0.46), dy + face * 0.04, dz + (i % 2) * 0.04, 0.45, 1.25, 1.4);
    }
    b.box('woodD', 0.025, 0.4, 0.032, s * (0.23 + face * 0.1), 0.42 + face * 0.04, -0.14, 0.35, ry, rz);
    b.box('woodD', 0.025, 0.4, 0.032, s * (0.23 + face * 0.1), 0.42 + face * 0.04, 0.18, 0.35, ry, rz);
  }
}

function shFan(b, war, s) {
  if (war) {
    // Shrouded turbine air-intake nacelle with bright intake lip, 6-blade rotor, spinner and rear exhaust louvres
    b.cbox('PD', 0.42, 0.16, 0.44, s * 0.06, 0.15, 0, 0.03);
    const cx = s * 0.08, cy = 0.45;
    b.tube('P', 0.32, 0.48, 14, cx, cy, 0);
    b.torus('L', 0.31, 0.045, cx, cy, 0.24, 0, 0, 0, 14);
    b.tube('K', 0.27, 0.08, 12, cx, cy, 0.2);
    b.gtube('G', 1.7, 0.25, 0.025, 12, cx, cy, 0.16);
    b.cone('L', 0.085, 0.18, 8, cx, cy, 0.27, H);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      b.box('L', 0.065, 0.24, 0.025, cx + Math.cos(a) * 0.13, cy + Math.sin(a) * 0.13, 0.22, 0.35, 0, a + H);
    }
    b.cbox('PD', 0.22, 0.09, 0.26, cx, cy + 0.33, -0.02, 0.02);
    b.box('W', 0.04, 0.12, 0.28, cx + s * 0.32, cy, 0);
    for (let i = -1; i <= 1; i++) b.box('K', 0.38, 0.04, 0.05, cx, cy + i * 0.1, -0.25, 0.3);
    return;
  }
  // Ice Lolly: giant twin-stick striped berry, citrus and cream popsicle standing upright in a chilled drip cup
  const rz = s * -0.14;
  b.cyl('cream', 0.25, 0.18, 0.14, 12, s * 0.04, 0.12, 0);
  b.torus('icing', 0.24, 0.028, s * 0.04, 0.18, 0, H, 0, 0, 12);
  for (const lobe of [-0.105, 0.105]) {
    b.rbox('wood', 0.075, 0.28, 0.038, s * 0.06 + lobe, 0.24, 0, 0.016, 0, 0, rz);
    b.rbox('cream', 0.235, 0.21, 0.22, s * 0.09 + lobe, 0.4, 0, 0.065, 0, 0, rz);
    b.rbox('butter', 0.235, 0.21, 0.22, s * 0.12 + lobe, 0.56, 0, 0.065, 0, 0, rz);
    b.rbox('berry', 0.235, 0.24, 0.22, s * 0.15 + lobe, 0.74, 0, 0.085, 0, 0, rz);
    b.ball('berry', 0.118, 1, s * 0.165 + lobe, 0.84, 0, 1, 1.05, 0.9);
  }
  for (const dx of [-0.14, 0.02, 0.15]) b.ball('cream', 0.042, 0, s * 0.08 + dx, 0.29, 0.1, 0.8, 1.7, 0.8);
}

function shSpike(b, war, s) {
  if (war) {
    // Three heavy chamfered steel ramming tusks / breaker blades raked up and outward from an armoured rack
    b.cbox('PD', 0.48, 0.14, 0.5, s * 0.07, 0.14, 0, 0.035);
    b.box('W', 0.05, 0.08, 0.42, s * 0.31, 0.14, 0);
    const tusks = [
      [0.2, 0.72, 0.24, s * 0.18, 0.5, 0, 0, 0, s * -0.36],
      [0.16, 0.58, 0.2, s * 0.13, 0.42, 0.17, 0.34, s * 0.18, s * -0.22],
      [0.16, 0.56, 0.2, s * 0.15, 0.41, -0.17, -0.32, s * -0.18, s * -0.46],
    ];
    for (const [w, h, d, x, y, z, rx, ry, rz] of tusks) {
      b.tbox('L', w, h, d, 0.12, 0.22, x, y, z, rx, ry, rz);
      b.tbox('PD', w * 1.08, h * 0.34, d * 1.08, 0.72, 0.78, x - s * 0.03, y - h * 0.3, z * 0.7, rx, ry, rz);
    }
    b.gbox('G', 2, 0.05, 0.05, 0.14, s * 0.31, 0.18, 0.14);
    return;
  }
  // Nacho Shards: three giant crisp tortilla triangles with melted queso & jalapeños wedged upright in a salsa pot
  b.cyl('pot', 0.29, 0.21, 0.18, 12, s * 0.05, 0.14, 0);
  b.torus('pot', 0.28, 0.03, s * 0.05, 0.22, 0, H, 0, 0, 12);
  b.cyl('tomato', 0.26, 0.26, 0.05, 10, s * 0.05, 0.22, 0);
  const chips = [
    [0.44, 0.68, 0.075, s * 0.16, 0.52, 0, 0, s * 0.08, s * -0.32],
    [0.38, 0.56, 0.07, s * 0.1, 0.45, 0.14, 0.32, 0.38, s * -0.18],
    [0.38, 0.54, 0.07, s * 0.13, 0.44, -0.14, -0.3, -0.36, s * -0.44],
  ];
  for (const [w, h, d, x, y, z, rx, ry, rz] of chips) {
    b.tbox('taco', w, h, d, 0.08, 0.55, x, y, z, rx, ry, rz);
    b.tbox('cheese', w * 0.52, h * 0.36, d * 1.18, 0.16, 0.7, x + s * 0.03, y + h * 0.14, z, rx, ry, rz);
  }
  b.ball('cream', 0.1, 1, s * 0.02, 0.27, 0.08, 1.15, 0.7, 1.1);
  for (const [dx, dz] of [[0.12, 0.09], [-0.08, -0.09]]) b.torus('leaf', 0.068, 0.024, s * 0.06 + dx, 0.26, dz, H, 0, 0, 8);
}

function shPod(b, war, s) {
  if (war) {
    // Heavy 4-cell VLS / micro-missile launcher box with blast hood, recessed launch tubes and seeker warheads
    b.cbox('K', 0.48, 0.16, 0.3, s * 0.06, 0.15, -0.02, 0.03);
    const cx = s * 0.08, cy = 0.4;
    b.cbox('P', 0.58, 0.46, 0.62, cx, cy, 0.02, 0.05);
    b.cbox('PD', 0.62, 0.09, 0.5, cx, cy + 0.25, 0.08, 0.03);
    for (const dx of [-0.14, 0.14]) for (const dy of [-0.11, 0.1]) {
      b.tube('K', 0.1, 0.1, 8, cx + dx, cy + dy, 0.31);
      b.cone('L', 0.07, 0.11, 8, cx + dx, cy + dy, 0.32, H);
      b.gball('R', 2.2, 0.036, 0, cx + dx, cy + dy, 0.37);
    }
    b.gbox('G', 2, 0.04, 0.1, 0.14, cx + s * 0.3, cy + 0.04, 0.14);
    b.box('W', 0.04, 0.08, 0.46, cx + s * 0.3, cy - 0.12, 0);
    for (const dx of [-0.14, 0.14]) b.cbox('K', 0.18, 0.28, 0.06, cx + dx, cy, -0.31, 0.02);
    return;
  }
  // Cupcake Box: tilted 2x2 bakery tray holding four plump frosted cupcakes topped with colourful sprinkles
  const cx = s * 0.07, tilt = 0.22, rz = s * -0.08;
  b.rbox('bun', 0.62, 0.22, 0.6, cx, 0.22, 0.02, 0.04, tilt, 0, rz);
  b.box('B', 0.64, 0.055, 0.62, cx, 0.21, 0.02, tilt, 0, rz);
  b.rbox('cream', 0.58, 0.28, 0.05, cx, 0.42, -0.26, 0.03, tilt - 0.35, 0, rz);
  const tops = ['icing', 'butter', 'berry', 'cream'], spr = ['tomato', 'leaf', 'butter', 'icing'];
  let idx = 0;
  for (const dx of [-0.145, 0.145]) for (const dz of [-0.135, 0.155]) {
    const x = cx + dx, y = 0.32 - dz * Math.sin(tilt), z = 0.02 + dz * Math.cos(tilt), fcol = tops[idx];
    b.cyl('cake', 0.125, 0.095, 0.15, 9, x, y, z, tilt, 0, rz);
    b.ball(fcol, 0.138, 1, x, y + 0.1, z + 0.02, 1.05, 0.85, 1.05);
    b.cone(fcol, 0.095, 0.12, 8, x, y + 0.19, z + 0.035, tilt, 0, rz);
    for (let k = 0; k < 3; k++) {
      const a = idx * 1.3 + k * 2.1;
      b.box(spr[(idx + k) % 4], 0.045, 0.022, 0.022, x + Math.cos(a) * 0.07, y + 0.16 + (k % 2) * 0.03, z + 0.03 + Math.sin(a) * 0.07, tilt, a, rz);
    }
    if (idx === 1) b.ball('cherry', 0.05, 0, x, y + 0.25, z + 0.05);
    idx++;
  }
}

function shBattery(b, war, s) {
  if (war) {
    // Twin armoured auxiliary capacitor canisters in a side-by-side cradle with top busbars and charge rings
    const cx = s * 0.08, rz = s * -0.1;
    b.cbox('PD', 0.5, 0.18, 0.56, cx, 0.16, 0, 0.03);
    for (const dz of [-0.15, 0.15]) {
      b.cyl('P', 0.16, 0.16, 0.54, 10, cx + s * 0.02, 0.44, dz, 0, 0, rz);
      b.cyl('PD', 0.14, 0.17, 0.08, 10, cx + s * 0.05, 0.73, dz, 0, 0, rz);
      b.cyl('K', 0.048, 0.048, 0.07, 6, cx + s * 0.06, 0.79, dz, 0, 0, rz);
      for (const dy of [0.3, 0.44, 0.58]) b.gcyl('G', 2.0, 0.166, 0.166, 0.032, 10, cx + s * (dy - 0.3) * 0.1, dy, dz, 0, 0, rz);
    }
    b.cbox('L', 0.12, 0.06, 0.4, cx + s * 0.06, 0.81, 0, 0.02, 0, 0, rz);
    b.cbox('K', 0.36, 0.07, 0.62, cx + s * 0.02, 0.44, 0, 0.02, 0, 0, rz);
    b.box('W', 0.04, 0.1, 0.22, cx + s * 0.2, 0.44, 0, 0, 0, rz);
    return;
  }
  // Juice Box: jumbo brick juice carton with folded corner ears, front citrus emblem and a tall bendy striped straw
  const cx = s * 0.08, rz = s * -0.1;
  b.rbox('wood', 0.48, 0.1, 0.36, cx - s * 0.02, 0.11, 0, 0.03);
  b.rbox('tomato', 0.46, 0.58, 0.32, cx, 0.4, 0, 0.045, 0, 0, rz);
  b.rbox('cream', 0.47, 0.14, 0.33, cx + s * 0.02, 0.61, 0, 0.035, 0, 0, rz);
  for (const dx of [-0.2, 0.2]) b.cone('cream', 0.07, 0.13, 4, cx + s * 0.03 + dx, 0.66, 0, 0, 0, dx > 0 ? -0.9 : 0.9);
  for (const dz of [-0.165, 0.165]) {
    b.cyl('cream', 0.145, 0.145, 0.025, 12, cx, 0.37, dz, H, 0, 0);
    b.cyl('butter', 0.12, 0.12, 0.035, 12, cx, 0.37, dz + Math.sign(dz) * 0.005, H, 0, 0);
    b.ball('leaf', 0.055, 0, cx + 0.09, 0.48, dz + Math.sign(dz) * 0.01, 1.5, 0.6, 0.5);
  }
  b.cyl('L', 0.06, 0.06, 0.02, 8, cx + s * 0.1, 0.69, 0.02, 0, 0, rz);
  b.flex(0.4, true);
  b.cyl('cream', 0.038, 0.038, 0.22, 7, cx + s * 0.12, 0.79, 0.02, 0, 0, rz);
  b.cyl('icing', 0.04, 0.04, 0.06, 7, cx + s * 0.12, 0.8, 0.02, 0, 0, rz);
  b.ball('cream', 0.044, 0, cx + s * 0.135, 0.9, 0.02);
  b.cyl('icing', 0.038, 0.038, 0.22, 7, cx + s * 0.22, 0.95, 0.04, 0.15, 0, s * -1.05);
  b.flex(0);
}

function shBell(b, war, s) {
  if (war) {
    // Salvage Beacon: armoured transceiver box, ringed mast, roll-caged high-intensity strobe dome and dipole aerials
    const cx = s * 0.06;
    b.cbox('PD', 0.44, 0.2, 0.42, cx, 0.17, 0, 0.035);
    b.gbox('G', 1.9, 0.22, 0.04, 0.025, cx, 0.18, 0.215);
    b.cyl('K', 0.065, 0.09, 0.32, 8, cx + s * 0.02, 0.41, 0);
    for (const dy of [0.34, 0.46]) b.torus('L', 0.09, 0.022, cx + s * 0.02, dy, 0, H, 0, 0, 8);
    b.cyl('P', 0.24, 0.14, 0.09, 10, cx + s * 0.02, 0.56, 0);
    b.gball('R', 2.5, 0.16, 1, cx + s * 0.02, 0.69, 0, 1, 1.15, 1);
    b.torus('L', 0.2, 0.024, cx + s * 0.02, 0.69, 0, 0, 0, 0, 12);
    b.torus('L', 0.2, 0.024, cx + s * 0.02, 0.69, 0, 0, H, 0, 12);
    b.cyl('PD', 0.1, 0.12, 0.05, 8, cx + s * 0.02, 0.89, 0);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.78;
      b.cyl('L', 0.016, 0.022, 0.26, 4, cx + s * 0.02 + Math.cos(a) * 0.24, 0.52, Math.sin(a) * 0.24, Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
    }
    return;
  }
  // Wobbly Jelly: tall fluted ruby-berry jelly mould on a porcelain dessert plate, topped with whipped cream & a cherry
  const cx = s * 0.06, rz = s * -0.08;
  b.cyl('cream', 0.38, 0.26, 0.07, 14, cx, 0.11, 0, 0, 0, rz);
  b.torus('butter', 0.37, 0.024, cx, 0.14, 0, H, 0, rz, 14);
  b.flex(0.42, true);
  b.lathe('cherry', [[0.31, 0], [0.3, 0.15], [0.25, 0.35], [0.17, 0.45], [0, 0.48]], 12, cx + s * 0.01, 0.14, 0, 0, 0, rz);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    b.ball('tomato', 0.082, 0, cx + s * 0.02 + Math.cos(a) * 0.24, 0.33, Math.sin(a) * 0.24, 0.9, 2.3, 0.9);
  }
  b.ball('cream', 0.042, 0, cx + 0.12, 0.44, 0.18, 0.65, 1.5, 0.45);
  b.ball('cream', 0.155, 1, cx + s * 0.04, 0.62, 0, 1.1, 0.72, 1.1);
  b.cone('cream', 0.11, 0.14, 8, cx + s * 0.05, 0.71, 0, 0, 0, rz);
  b.ball('berry', 0.068, 1, cx + s * 0.06, 0.8, 0.01);
  b.cyl('leaf', 0.015, 0.015, 0.14, 4, cx + s * 0.1, 0.88, 0.01, 0, 0, s * -0.45);
  b.flex(0);
}

function shSyrup(b, war, s) {
  const cx = s * 0.07, rz = s * -0.1;
  if (war) {
    // Adhesive Mortar: stubby canted canister launcher in an armoured recoil cradle with pressurized gel tank
    b.cbox('PD', 0.46, 0.2, 0.42, cx, 0.18, -0.02, 0.035);
    b.cyl('P', 0.2, 0.22, 0.48, 12, cx, 0.42, 0.04, 0.42, 0, rz);
    b.torus('L', 0.205, 0.034, cx + s * 0.02, 0.61, 0.13, H + 0.42, 0, rz, 12);
    b.gcyl('G', 2.1, 0.16, 0.16, 0.03, 10, cx + s * 0.02, 0.6, 0.125, 0.42, 0, rz);
    b.cyl('W', 0.095, 0.095, 0.36, 8, cx + s * 0.22, 0.38, -0.02, 0.42, 0, rz);
    for (const dy of [-0.08, 0.08]) b.torus('K', 0.098, 0.02, cx + s * 0.22, 0.38 + dy, -0.02 + dy * 0.4, H + 0.42, 0, rz, 8);
    b.gbox('G', 2, 0.04, 0.08, 0.12, cx - s * 0.2, 0.38, 0.12);
    return;
  }
  // Honey Pot: plump ribbed golden ceramic jar brimming with amber honey drips and an angled wooden dipper
  b.lathe('butter', [[0.23, 0], [0.34, 0.14], [0.35, 0.3], [0.25, 0.44], [0.28, 0.5]], 12, cx, 0.1, 0, 0, 0, rz);
  for (const dy of [0.24, 0.38]) b.torus('crust', 0.335, 0.024, cx + s * 0.015, dy, 0, H, 0, rz, 12);
  b.cyl('cheese', 0.25, 0.25, 0.05, 10, cx + s * 0.04, 0.59, 0, 0, 0, rz);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.25 + 0.3, len = 0.07 + (i % 2) * 0.04;
    b.ball('cheese', 0.052, 0, cx + s * 0.03 + Math.cos(a) * 0.27, 0.54 - len * 0.5, Math.sin(a) * 0.27, 0.85, 1.85, 0.85);
  }
  b.flex(0.32, true);
  b.cyl('wood', 0.03, 0.03, 0.38, 6, cx + s * 0.15, 0.72, 0.02, 0.14, 0, s * -0.48);
  for (let i = 0; i < 3; i++) b.torus('cheese', 0.068 - i * 0.008, 0.02, cx + s * 0.08, 0.62 + i * 0.035, 0.01, H + 0.14, 0, s * -0.48, 8);
  b.ball('woodD', 0.05, 0, cx + s * 0.24, 0.89, 0.04);
  b.flex(0);
}

function shFrost(b, war, s) {
  const cx = s * 0.07, rz = s * -0.1;
  if (war) {
    // Cryo Mister: insulated cryo Dewar bottle in roll-cage ribs with forward misting cone and glowing cryo throat
    b.cbox('K', 0.44, 0.14, 0.44, cx, 0.14, 0, 0.03);
    b.cyl('P', 0.21, 0.21, 0.46, 12, cx, 0.4, -0.04, 0.16, 0, rz);
    b.ball('PD', 0.205, 1, cx + s * 0.02, 0.63, 0, 1, 0.55, 1);
    for (const dy of [0.28, 0.5]) b.torus('L', 0.225, 0.024, cx + s * 0.01, dy, -0.04 + (dy - 0.4) * 0.16, H + 0.16, 0, rz, 12);
    b.cyl('L', 0.15, 0.09, 0.22, 10, cx, 0.44, 0.22, H + 0.12);
    b.torus('PD', 0.148, 0.024, cx, 0.43, 0.32, 0.12, 0, 0, 10);
    b.gtube('G', 2.4, 0.115, 0.035, 10, cx, 0.43, 0.315);
    b.torus('W', 0.085, 0.02, cx + s * 0.03, 0.72, 0.01, H, 0, rz, 8);
    return;
  }
  // Snow Cone: striped paper cone heaped with pale-blue shaved ice, dual berry/blue syrup drizzle and tasting spoon
  b.cyl('cream', 0.3, 0.13, 0.34, 12, cx, 0.25, 0, 0, 0, rz);
  b.cyl('tomato', 0.25, 0.2, 0.08, 12, cx + s * 0.005, 0.26, 0, 0, 0, rz);
  b.torus('cream', 0.3, 0.026, cx + s * 0.02, 0.42, 0, H, 0, rz, 12);
  b.ball(0xbfefff, 0.3, 1, cx + s * 0.03, 0.52, 0, 1.06, 1.02, 1.06);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    b.ball(i % 2 ? 0xdff6ff : 0x7ad8ff, 0.13, 0, cx + s * 0.03 + Math.cos(a) * 0.17, 0.52 + (i % 2) * 0.08, Math.sin(a) * 0.17);
  }
  b.ball('cherry', 0.21, 1, cx + s * 0.04, 0.67, 0.01, 1.12, 0.58, 1.1);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + 0.4;
    b.ball('cherry', 0.065, 0, cx + s * 0.04 + Math.cos(a) * 0.21, 0.61, Math.sin(a) * 0.21, 0.9, 1.5, 0.9);
  }
  b.flex(0.3, true);
  b.rbox('icing', 0.055, 0.24, 0.022, cx + s * 0.2, 0.73, 0.04, 0.01, 0.15, 0.2, s * -0.58);
  b.ball('icing', 0.058, 0, cx + s * 0.13, 0.64, 0.02, 1.1, 0.5, 1.3);
  b.flex(0);
}

function shSpark(b, war, s) {
  const cx = s * 0.07, rz = s * -0.09;
  if (war) {
    // Arc Coil: transformer base, triple-toroid high-voltage Tesla spire and glowing cyan discharge sphere
    b.cbox('PD', 0.46, 0.18, 0.44, cx, 0.16, 0, 0.035);
    b.box('W', 0.04, 0.09, 0.28, cx + s * 0.23, 0.16, 0);
    b.cyl('K', 0.09, 0.13, 0.5, 10, cx + s * 0.02, 0.48, 0, 0, 0, rz);
    for (let i = 0; i < 3; i++) {
      const dy = 0.35 + i * 0.14, r = 0.24 - i * 0.03;
      b.torus('L', r, 0.03, cx + s * (0.015 + i * 0.012), dy, 0, H, 0, rz, 12);
      b.gcyl('G', 2.2, 0.105, 0.105, 0.045, 10, cx + s * (0.015 + i * 0.012), dy + 0.06, 0, 0, 0, rz);
    }
    b.gball('G', 2.6, 0.14, 1, cx + s * 0.055, 0.79, 0);
    for (const dz of [-0.15, 0.15]) b.cyl('P', 0.045, 0.055, 0.16, 6, cx - s * 0.14, 0.3, dz);
    return;
  }
  // Sherbet Cup: striped parlor cup overflowing with fizzy lemon sherbet foam, upright lemon wheel & popping crystals
  b.cyl('cream', 0.29, 0.18, 0.36, 12, cx, 0.27, 0, 0, 0, rz);
  b.cyl('icing', 0.26, 0.22, 0.09, 12, cx + s * 0.005, 0.27, 0, 0, 0, rz);
  b.torus('cream', 0.29, 0.026, cx + s * 0.02, 0.45, 0, H, 0, rz, 12);
  b.ball('butter', 0.26, 1, cx + s * 0.03, 0.52, 0, 1.06, 0.8, 1.06);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + 0.4;
    b.ball('cream', 0.095, 0, cx + s * 0.03 + Math.cos(a) * 0.15, 0.58, Math.sin(a) * 0.15);
  }
  b.cyl('butter', 0.2, 0.2, 0.04, 12, cx + s * 0.19, 0.65, 0.03, 0, 0.25, H * 0.88);
  b.cyl('cream', 0.175, 0.175, 0.046, 12, cx + s * 0.19, 0.65, 0.03, 0, 0.25, H * 0.88);
  b.cyl(0xffe85a, 0.15, 0.15, 0.052, 12, cx + s * 0.19, 0.65, 0.03, 0, 0.25, H * 0.88);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.25;
    b.box(i % 2 ? 0x6fd0ff : 'tomato', 0.045, 0.045, 0.045, cx + Math.cos(a) * 0.14, 0.65 + (i % 2) * 0.04, Math.sin(a) * 0.14, a, a, 0);
  }
  b.flex(0.35, true);
  b.cyl('tomato', 0.032, 0.032, 0.28, 6, cx - s * 0.08, 0.72, -0.04, -0.18, 0, s * 0.24);
  b.flex(0);
}

function shSkillet(b, war, s) {
  const cx = s * 0.07, rz = s * -0.12;
  if (war) {
    // Flare Pod: armoured incendiary launcher box with three angled brass/steel mortar tubes and glowing thermal caps
    b.cbox('K', 0.44, 0.15, 0.38, cx, 0.15, 0, 0.03);
    b.cbox('P', 0.52, 0.34, 0.48, cx, 0.34, 0.02, 0.04, 0.26, 0, rz);
    b.cbox('PD', 0.54, 0.08, 0.22, cx, 0.5, -0.12, 0.025, 0.26, 0, rz);
    for (const i of [-1, 0, 1]) {
      const tx = cx + i * 0.145, ty = 0.5 + (i === 0 ? 0.04 : 0), tz = 0.14;
      b.cyl('L', 0.078, 0.082, 0.28, 8, tx, ty, tz, 0.52, i * 0.1, rz);
      b.torus('K', 0.082, 0.018, tx + Math.sin(i * 0.1) * 0.04, ty + 0.11, tz + 0.07, H + 0.52, 0, rz, 8);
      b.gball('R', 2.3, 0.056, 0, tx + Math.sin(i * 0.1) * 0.04, ty + 0.115, tz + 0.075);
    }
    b.box('W', 0.04, 0.09, 0.36, cx + s * 0.26, 0.32, 0.02, 0.26, 0, rz);
    return;
  }
  // Sizzling Skillet: tilted cast-iron frying pan on a hot burner ring with seared steak, melting butter & chili
  const tilt = 0.28;
  b.cyl('pot', 0.22, 0.25, 0.15, 10, cx - s * 0.01, 0.15, 0.01);
  b.torus('tomato', 0.19, 0.024, cx - s * 0.01, 0.2, 0.02, H + tilt * 0.5, 0, rz * 0.5, 10);
  b.cyl('pot', 0.35, 0.29, 0.11, 14, cx, 0.27, 0.04, tilt, 0, rz);
  b.torus('pot', 0.34, 0.032, cx + s * 0.01, 0.32, 0.06, H + tilt, 0, 0, 14);
  b.rbox('pot', 0.1, 0.048, 0.36, cx + s * 0.13, 0.42, -0.33, 0.02, tilt - 0.08, s * -0.3, rz);
  b.cyl('pot', 0.065, 0.065, 0.04, 8, cx + s * 0.19, 0.47, -0.5, tilt - 0.08, 0, rz);
  b.rbox('meat', 0.34, 0.11, 0.26, cx + s * 0.01, 0.32, 0.06, 0.045, tilt, 0.2, rz);
  for (const dx of [-0.08, 0.0, 0.08]) b.box('woodD', 0.025, 0.025, 0.22, cx + dx, 0.37, 0.08, tilt, 0.2, rz);
  b.rbox('butter', 0.13, 0.05, 0.13, cx - s * 0.05, 0.39, 0.09, 0.02, tilt, 0.6, rz);
  b.ball('tomato', 0.09, 1, cx + s * 0.12, 0.37, 0.12, 1.3, 0.85, 0.9);
  b.ball('leaf', 0.06, 0, cx - s * 0.11, 0.35, -0.04, 1.5, 0.4, 0.9);
}

function shFluff(b, war, s) {
  const cx = s * 0.07, rz = s * -0.1;
  if (war) {
    // Trophy APS: rotating radar turret block with phased-array cheek panels and twin side counter-munition tubes
    b.cbox('P', 0.44, 0.34, 0.42, cx, 0.28, 0, 0.04);
    for (const [dx, dz, ry] of [[0, 0.22, 0], [s * 0.23, 0, H]]) {
      b.cbox('PD', 0.24, 0.18, 0.05, cx + dx, 0.3, dz, 0.02, 0, ry, 0);
      b.gbox('G', 2.0, 0.16, 0.04, 0.02, cx + dx * 1.08, 0.3, dz * 1.08, 0, ry, 0);
    }
    b.cbox('K', 0.58, 0.08, 0.16, cx, 0.49, 0, 0.02);
    for (const dx of [-0.25, 0.25]) {
      b.tube('L', 0.1, 0.36, 8, cx + dx, 0.5, 0.04);
      b.torus('K', 0.1, 0.022, cx + dx, 0.5, 0.22, 0, 0, 0, 8);
      b.gtube('R', 2.1, 0.068, 0.03, 8, cx + dx, 0.5, 0.215);
    }
    b.gball('G', 2.2, 0.075, 1, cx, 0.56, 0.02);
    b.box('W', 0.28, 0.06, 0.04, cx, 0.16, -0.21);
    return;
  }
  // Cotton Candy: tall billowing spun-sugar cloud in pink & pastel sky-blue on a paper cone wand
  b.cone('cream', 0.075, 0.36, 8, cx, 0.25, 0, Math.PI, 0, rz);
  b.torus('tomato', 0.08, 0.024, cx + s * 0.015, 0.34, 0, H, 0, rz, 8);
  b.flex(0.45, true);
  b.ball('icing', 0.3, 1, cx + s * 0.04, 0.58, 0, 1.08, 1.18, 1.06);
  for (const [dx, dy, dz, col] of [[-0.14, 0.52, 0.12, 0xffb8dc], [0.16, 0.54, -0.1, 0xffb8dc], [0.12, 0.66, 0.12, 0xbfefff], [-0.12, 0.68, -0.1, 0xbfefff]]) {
    b.ball(col, 0.185, 1, cx + s * 0.04 + dx, dy, dz);
  }
  b.ball('icing', 0.19, 1, cx + s * 0.06, 0.8, 0, 1.05, 0.95, 1.05);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + 0.5;
    b.box('butter', 0.045, 0.045, 0.025, cx + s * 0.04 + Math.cos(a) * 0.28, 0.58 + (i % 2) * 0.1, Math.sin(a) * 0.28, 0, a, 0.5);
  }
  b.flex(0);
}

function shStack(b, war, s) {
  const cx = s * 0.07, rz = s * -0.09;
  if (war) {
    // Gyro Ballast: heavy armoured stabilization cradle carrying an oversized vertical flywheel drum and counterweight arch
    b.cbox('PD', 0.5, 0.22, 0.5, cx, 0.19, 0, 0.04);
    b.cyl('P', 0.31, 0.31, 0.24, 14, cx + s * 0.03, 0.48, 0, 0, 0, H + rz);
    b.torus('L', 0.315, 0.044, cx + s * 0.03, 0.48, 0, 0, H, rz, 14);
    b.gcyl('G', 2.0, 0.318, 0.318, 0.032, 14, cx + s * 0.03, 0.48, 0, 0, 0, H + rz);
    for (const dz of [-0.22, 0.22]) b.cbox('K', 0.14, 0.44, 0.08, cx + s * 0.03, 0.5, dz, 0.02, 0, 0, rz);
    b.cbox('L', 0.26, 0.08, 0.52, cx + s * 0.05, 0.74, 0, 0.025, 0, 0, rz);
    b.box('W', 0.04, 0.1, 0.36, cx + s * 0.28, 0.2, 0);
    return;
  }
  // Pancake Stack: 4-high golden pancake tower on a breakfast plate with crooked butter pat, maple cascade & berries
  b.cyl('cream', 0.39, 0.27, 0.06, 12, cx, 0.11, 0, 0, 0, rz);
  for (let i = 0; i < 4; i++) {
    const r = 0.31 - i * 0.012, dy = 0.19 + i * 0.115, ox = cx + s * i * 0.01;
    b.cyl('cake', r, r + 0.01, 0.095, 12, ox, dy, 0, 0, 0, rz);
    b.torus('toast', r - 0.01, 0.032, ox, dy, 0, H, 0, rz, 12);
  }
  b.cyl('syrup', 0.24, 0.25, 0.03, 12, cx + s * 0.04, 0.61, 0, 0, 0, rz);
  for (const a of [0.3, 1.9, 4.5]) {
    b.rbox('syrup', 0.065, 0.3, 0.065, cx + s * 0.03 + Math.cos(a) * 0.29, 0.44, Math.sin(a) * 0.29, 0.03, 0, 0, rz);
  }
  b.rbox('butter', 0.19, 0.065, 0.19, cx + s * 0.05, 0.66, 0.02, 0.02, 0, 0.45, rz);
  for (const [dx, dz] of [[-0.1, -0.09], [0.12, -0.07]]) b.ball('berry', 0.058, 0, cx + s * 0.04 + dx, 0.65, dz);
}

function shEgg(b, war, s) {
  const cx = s * 0.07, rz = s * -0.1;
  if (war) {
    // Laser Designator: squared electro-optical targeter pod with sun-visor brow, dual asymmetric lenses and comms whip
    b.cyl('K', 0.2, 0.22, 0.15, 10, cx - s * 0.02, 0.14, 0);
    b.cbox('P', 0.52, 0.36, 0.54, cx, 0.38, 0.02, 0.04);
    b.cbox('PD', 0.56, 0.09, 0.22, cx, 0.55, 0.22, 0.025);
    b.torus('K', 0.13, 0.026, cx - 0.1, 0.37, 0.29, 0, 0, 0, 10);
    b.gtube('R', 2.4, 0.105, 0.035, 10, cx - 0.1, 0.37, 0.285);
    b.torus('K', 0.08, 0.022, cx + 0.13, 0.4, 0.29, 0, 0, 0, 8);
    b.gtube('G', 2.3, 0.06, 0.035, 8, cx + 0.13, 0.4, 0.285);
    b.box('W', 0.04, 0.09, 0.34, cx + s * 0.26, 0.34, 0);
    b.flex(0.45, true);
    b.cyl('L', 0.018, 0.025, 0.34, 5, cx + s * 0.18, 0.72, -0.14, -0.2, 0, rz);
    b.flex(0);
    return;
  }
  // Deviled Egg: upright halved egg on a crisp lettuce bed with piped golden yolk, paprika flecks & green olive "pupil"
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    b.ball('lettuce', 0.15, 0, cx + Math.cos(a) * 0.22, 0.14, Math.sin(a) * 0.22, 1.45, 0.4, 1.2);
  }
  b.ball('cream', 0.32, 1, cx + s * 0.03, 0.44, -0.02, 0.94, 1.25, 0.76);
  b.ball('butter', 0.19, 1, cx + s * 0.04, 0.41, 0.18, 1.02, 1.02, 0.72);
  b.cone('cheese', 0.13, 0.13, 7, cx + s * 0.04, 0.41, 0.27, H - 0.1);
  b.torus('leaf', 0.062, 0.022, cx + s * 0.04, 0.42, 0.31, 0, 0, 0, 10);
  for (const [dx, dy] of [[-0.09, 0.48], [0.09, 0.47], [-0.07, 0.34], [0.08, 0.35]]) b.box('tomato', 0.032, 0.032, 0.02, cx + s * 0.04 + dx, dy, 0.25);
  b.flex(0.35, true);
  for (const dx of [-0.05, 0.06]) b.cyl('leaf', 0.02, 0.02, 0.26, 5, cx + dx, 0.72, -0.08, -0.22, 0, dx * -2.2);
  b.flex(0);
}

function shSteam(b, war, s) {
  const cx = s * 0.07, rz = s * -0.1;
  if (war) {
    // Smoke Discharger: angled armoured cheek bracket fanning four heavy smoke-grenade barrels with steel weather caps
    b.cbox('PD', 0.48, 0.22, 0.4, cx, 0.19, -0.02, 0.035);
    const tubes = [
      [-0.15, 0.44, 0.1, 0.56, -0.28, s * -0.18],
      [-0.05, 0.48, 0.12, 0.46, -0.08, s * -0.24],
      [0.06, 0.48, 0.12, 0.46, 0.1, s * -0.32],
      [0.16, 0.44, 0.1, 0.56, 0.28, s * -0.4],
    ];
    for (const [dx, ty, tz, rx, ry, trz] of tubes) {
      b.cyl('P', 0.088, 0.08, 0.38, 8, cx + dx, ty, tz, rx, ry, trz);
      b.cyl('L', 0.098, 0.098, 0.045, 8, cx + dx + Math.sin(ry) * 0.1, ty + 0.14, tz + 0.11, rx, ry, trz);
    }
    b.cbox('K', 0.52, 0.06, 0.08, cx, 0.38, 0.06, 0.02);
    b.gbox('G', 2.0, 0.04, 0.08, 0.12, cx + s * 0.24, 0.2, 0.08);
    b.box('W', 0.32, 0.06, 0.04, cx, 0.18, -0.22);
    return;
  }
  // Bao Steamer: round woven-bamboo dim sum basket with green leaf liner, three pleated bao buns & propped bamboo lid
  const tilt = 0.16;
  b.cyl('wood', 0.37, 0.35, 0.22, 12, cx, 0.22, 0.02, tilt, 0, rz);
  for (const dy of [0.13, 0.32]) b.torus('woodD', 0.37, 0.03, cx + s * 0.01, dy, 0.02 + (dy - 0.22) * 0.16, H + tilt, 0, rz, 12);
  b.cyl('leaf', 0.33, 0.33, 0.03, 12, cx + s * 0.01, 0.3, 0.03, tilt, 0, rz);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.5, bx = cx + s * 0.01 + Math.cos(a) * 0.15, bz = 0.04 + Math.sin(a) * 0.15, by = 0.37 - Math.sin(a) * 0.025;
    b.ball('bun', 0.15, 1, bx, by, bz, 1.06, 0.84, 1.06);
    b.cone('cream', 0.055, 0.065, 6, bx, by + 0.12, bz, tilt);
    b.ball('tomato', 0.028, 0, bx, by + 0.145, bz);
  }
  const lrx = -0.55, lrz = s * -0.72;
  b.cyl('woodD', 0.365, 0.365, 0.055, 12, cx + s * 0.22, 0.49, -0.14, lrx, 0, lrz);
  b.cyl('wood', 0.33, 0.33, 0.082, 12, cx + s * 0.22, 0.49, -0.14, lrx, 0, lrz);
  b.cyl('woodD', 0.08, 0.095, 0.07, 8, cx + s * 0.26, 0.54, -0.17, lrx, 0, lrz);
}

/** @param {string} id @param {any} pal @param {any} mat @param {number} [side] */
export function buildShoulder(id, pal, mat, side = 1) {
  const b = new Builder(pal), war = isWar(), s = side || 1;
  pedestal(b, war, s);
  switch (id) {
    case 'sh_lamp': shLamp(b, war, s); break;
    case 'sh_plate': shPlate(b, war, s); break;
    case 'sh_fan': shFan(b, war, s); break;
    case 'sh_spike': shSpike(b, war, s); break;
    case 'sh_pod': shPod(b, war, s); break;
    case 'sh_battery': shBattery(b, war, s); break;
    case 'sh_bell': shBell(b, war, s); break;
    case 'sh_syrup': shSyrup(b, war, s); break;
    case 'sh_frost': shFrost(b, war, s); break;
    case 'sh_spark': shSpark(b, war, s); break;
    case 'sh_skillet': shSkillet(b, war, s); break;
    case 'sh_fluff': shFluff(b, war, s); break;
    case 'sh_stack': shStack(b, war, s); break;
    case 'sh_egg': shEgg(b, war, s); break;
    case 'sh_steam': shSteam(b, war, s); break;
  }
  return { group: b.build(mat) };
}
