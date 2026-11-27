// Things a frame can wear: hats and scarves. Drawn straight into whatever Builder is passed in, so a hat costs no extra mesh:
// it becomes part of the head it sits on (frames), or of the villager it belongs to.
// o = { ty: top of the skull, cz: skull centre z, r: skull radius, ny: neck height, nr: neck radius, col, alt, war }
const H = Math.PI / 2, TAU = Math.PI * 2;
const CREAM = 0xfff6e8, STRAW = 0xe8c878, STRAW_D = 0xc8a050;

export const WEAR_KINDS = ['straw', 'beret', 'bobble', 'chef', 'scarf', 'crown'];

function scarf(b, o, long) {
  const { ny, nr, cz, col, alt } = o, t = Math.max(0.055, nr * 0.2);
  b.torus(col, nr, t, 0, ny, cz, H, 0, 0, 12);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3; b.ball(alt, t * 0.8, 0, Math.cos(a) * nr, ny + 0.012, cz + Math.sin(a) * nr, 1.5, 1.04, 1.5); } // stripes round the wrap
  b.ball(col, t * 1.5, 0, nr * 0.62, ny - 0.01, cz + nr * 0.8, 1, 0.9, 0.9);                                                                              // the knot
  const L = long ? 0.62 : 0.3;
  b.flex(0.5, true);
  b.rbox(col, t * 2.2, L, t * 0.9, nr * 0.62, ny - L / 2 - 0.03, cz + nr * 0.86, 0.03, 0.12, 0, -0.1);
  b.rbox(alt, t * 2.3, 0.07, t * 0.95, nr * 0.63 + 0.02, ny - L * 0.55, cz + nr * 0.88, 0.02, 0.12, 0, -0.1);
  b.rbox(alt, t * 2.3, 0.07, t * 0.95, nr * 0.66 + 0.04, ny - L * 0.9, cz + nr * 0.9, 0.02, 0.12, 0, -0.1);
  if (long) { b.rbox(col, t * 2.0, L * 0.7, t * 0.9, nr * 0.2, ny - L * 0.35 - 0.03, cz - nr * 0.95, 0.03, -0.25, 0, 0.12); b.rbox(alt, t * 2.1, 0.07, t * 0.95, nr * 0.16, ny - L * 0.62, cz - nr * 1.02, 0.02, -0.25, 0, 0.12); }
  b.flex(0);
}

function kerchief(b, o) {
  const { ny, nr, cz, col, alt } = o, t = Math.max(0.045, nr * 0.16);
  b.torus(col, nr, t, 0, ny, cz, H, 0, 0, 12);
  b.cone(col, nr * 0.6, nr * 0.75, 3, 0, ny - nr * 0.34, cz + nr * 0.92, Math.PI + 0.2, 0, 0);
  b.ball(alt, t * 1.1, 0, 0, ny, cz + nr + t * 0.4);
}

export function wearOn(b, kind, o) {
  const { ty, cz, r, col, alt = CREAM, war } = o;
  if (war) { // the war layer reads the same slot as issued kit: a field cap, or a neck shroud
    if (kind === 'scarf') { b.torus('K', o.nr, Math.max(0.06, o.nr * 0.22), 0, o.ny, cz, H, 0, 0, 10); b.cbox('M', o.nr * 1.3, 0.3, 0.05, 0, o.ny - 0.16, cz + o.nr * 0.9, 0.02, 0.15); return; }
    b.cyl('K', r * 0.98, r * 1.06, 0.14, 8, 0, ty + 0.05, cz); b.cbox('M', r * 1.5, 0.04, r * 0.9, 0, ty + 0.0, cz + r * 0.95, 0.015, 0.12); b.box(kind === 'crown' ? 'L' : 'B', r * 0.5, 0.06, 0.03, 0, ty + 0.06, cz + r * 1.03);
    if (kind === 'crown') for (const s of [1, -1]) b.box('L', 0.05, 0.05, 0.05, s * r * 0.5, ty + 0.14, cz);
    return;
  }
  switch (kind) {
    case 'straw':
      b.cyl(STRAW, r * 1.9, r * 2.0, 0.035, 14, 0, ty + 0.02, cz, 0.06); b.torus(STRAW_D, r * 1.95, 0.022, 0, ty + 0.02, cz, H + 0.06, 0, 0, 14);
      b.cyl(STRAW, r * 0.86, r * 1.0, 0.24, 12, 0, ty + 0.15, cz); b.ball(STRAW, r * 0.86, 1, 0, ty + 0.27, cz, 1, 0.28, 1);
      b.cyl(col, r * 1.02, r * 1.03, 0.07, 12, 0, ty + 0.08, cz); b.ball(alt, 0.05, 0, r * 0.7, ty + 0.1, cz + r * 0.76);
      for (let i = 0; i < 4; i++) b.torus(STRAW_D, r * (0.9 + i * 0.26), 0.008, 0, ty + 0.042 - i * 0.003, cz, H + 0.06, 0, 0, 12); // the weave
      break;
    case 'beret':
      b.ball(col, r * 1.25, 1, r * 0.16, ty + 0.1, cz - 0.02, 1.05, 0.34, 1); b.torus(alt, r * 0.9, 0.035, 0, ty + 0.03, cz, H, 0, 0, 12); b.cyl(col, 0.02, 0.02, 0.1, 4, r * 0.16, ty + 0.25, cz - 0.02); b.ball(col, 0.035, 0, r * 0.16, ty + 0.31, cz - 0.02);
      kerchief(b, o);
      break;
    case 'bobble':
      b.ball(col, r * 1.04, 1, 0, ty + 0.03, cz, 1, 0.92, 1); b.torus(alt, r * 1.02, 0.07, 0, ty + 0.04, cz, H, 0, 0, 12);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.box(col, 0.03, 0.12, 0.03, Math.cos(a) * r * 1.06, ty + 0.04, cz + Math.sin(a) * r * 1.06, 0, -a, 0); } // ribbing on the cuff
      b.torus(alt, r * 0.8, 0.025, 0, ty + 0.52 * r + 0.14, cz, H, 0, 0, 10);
      b.flex(0.4, true); b.ball(alt, 0.13, 1, 0, ty + r * 0.98 + 0.1, cz); b.flex(0);
      scarf(b, o, true);
      break;
    case 'chef':
      b.cyl(CREAM, r * 0.92, r * 0.96, 0.3, 12, 0, ty + 0.16, cz); b.torus(0xe8dcc8, r * 0.96, 0.03, 0, ty + 0.04, cz, H, 0, 0, 12);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.ball(CREAM, r * 0.52, 1, Math.cos(a) * r * 0.6, ty + 0.4, cz + Math.sin(a) * r * 0.6, 1, 0.8, 1); }
      b.ball(CREAM, r * 0.8, 1, 0, ty + 0.44, cz, 1, 0.7, 1);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.box(0xe8dcc8, 0.012, 0.24, 0.012, Math.cos(a) * r * 0.95, ty + 0.17, cz + Math.sin(a) * r * 0.95); } // pleats
      kerchief(b, { ...o, col: 0xe2573d });
      break;
    case 'crown':
      b.cyl(0xffd84a, r * 0.9, r * 0.9, 0.12, 10, 0, ty + 0.07, cz); b.torus(0xe8a83a, r * 0.9, 0.02, 0, ty + 0.02, cz, H, 0, 0, 10);
      for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; b.cone(0xffd84a, 0.085, 0.2, 4, Math.cos(a) * r * 0.86, ty + 0.22, cz + Math.sin(a) * r * 0.86); b.ball(i % 2 ? col : alt, 0.035, 0, Math.cos(a) * r * 0.93, ty + 0.08, cz + Math.sin(a) * r * 0.93); }
      break;
    default: scarf(b, o, true);
  }
}
