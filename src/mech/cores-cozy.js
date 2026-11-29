// @ts-check
// Cozy (Market-layer) culinary body sculpts and curvature-aware dish garnishes.
// Every generated species in SPEC gets a distinct, food-authentic silhouette and surface-hugging toppings
// merged into its single Builder mesh (zero extra draw calls; War-layer hulls remain in species-build.js).

const H = Math.PI / 2, TAU = Math.PI * 2, CREAM = 0xfffbe8;
const pr = (i) => { const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return x - Math.floor(x); };

/** Radial ruffle around an elliptical or circular dish rim (replaces square frill on round dishes). */
export function roundFrill(b, key, rx, rz, y, n = 16, sz = 0.24) {
  const pd = b.isDeco; b.deco(true);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, r = 0.96 + pr(i + 5) * 0.07;
    const x = Math.cos(a) * rx * r, z = Math.sin(a) * rz * r;
    b.ball(key, sz * 0.56, 0, x, y + (pr(i + 9) - 0.5) * 0.04, z, 1.35, 0.38, 0.95);
  }
  b.deco(pd);
}

/** Radial sauce/glaze drips hugging a circular or elliptical rim (replaces square drips on round dishes). */
export function roundDrips(b, key, rx, rz, y, n = 8, seed = 0) {
  const pd = b.isDeco; b.deco(true);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + pr(i + seed) * 0.35, h = 0.1 + pr(i + seed + 7) * 0.18;
    const x = Math.cos(a) * rx, z = Math.sin(a) * rz;
    b.box(key, 0.11, h, 0.055, x, y - h * 0.48, z, 0, -a + H, 0);
    b.ball(key, 0.055, 0, x, y - h * 0.92, z, 1, 1.2, 1);
  }
  b.deco(pd);
}

/** Height and surface-normal tilt on an ellipsoid centered at (0, yc, 0) with full axes (w, h, d). */
function ballAt(w, h, d, yc, x, z) {
  const ux = x / (w * 0.5), uz = z / (d * 0.5), q = Math.min(0.92, ux * ux + uz * uz);
  const sy = Math.sqrt(Math.max(0.04, 1 - q)), y = yc + h * 0.5 * sy;
  const nx = ux / (w * 0.5), ny = sy / (h * 0.5), nz = uz / (d * 0.5), nl = Math.hypot(nx, ny, nz) || 1;
  return { y, rx: Math.asin(Math.max(-0.85, Math.min(0.85, nz / nl))), rz: -Math.asin(Math.max(-0.85, Math.min(0.85, nx / nl))) };
}

/** Ceramic or wooden bowl shell with foot ring, glazed rim, and recessed broth/filling meniscus. */
function buildBowl(b, outer, rim, fill, w, h, d, y0) {
  const k = d / w, top = y0 + h;
  b.lathe(outer, [[w * 0.28, 0], [w * 0.45, h * 0.38], [w * 0.51, h * 0.88], [w * 0.52, h], [w * 0.46, h], [w * 0.42, h * 0.72], [0, h * 0.68]], 16, 0, y0, 0, 0, 0, 0, 1, k);
  b.torus(rim, w * 0.49, 0.038, 0, top - 0.02, 0, H, 0, 0, 16);
  b.lathe(rim, [[w * 0.24, 0], [w * 0.3, 0.05], [w * 0.26, 0.09]], 14, 0, y0 - 0.04, 0, 0, 0, 0, 1, k);
  b.lathe(fill, [[0, 0], [w * 0.45, 0], [w * 0.45, 0.06], [0, 0.06]], 16, 0, top - 0.1, 0, 0, 0, 0, 1, k);
  return top - 0.05;
}

/**
 * Build the Cozy culinary body and its surface-fitted toppings into Builder `b`.
 * @param {any} S species entry from SPEC
 * @param {any} b Builder instance
 * @param {number} y0 base height above the charger platter (0.72)
 */
export function buildCozyCore(S, b, y0) {
  const c = S.c, [c1, c2, c3] = c.c, w = c.w, h = c.h, d = c.d, k = d / w, yc = y0 + h * 0.5, top = y0 + h;
  switch (S.s) {
    case 'seal': {
      /* Omakase futomaki/nigiri roll: seasoned rice cylinder, crisp nori belt, marbled salmon belly & ikura roe. */
      b.lathe(c1, [[0, -w * 0.5], [h * 0.46, -w * 0.48], [h * 0.5, 0], [h * 0.46, w * 0.48], [0, w * 0.5]], 16, 0, yc, 0, 0, 0, H, 1, d / h);
      b.lathe(c2, [[h * 0.515, -w * 0.2], [h * 0.515, w * 0.2]], 16, 0, yc, 0, 0, 0, H, 1, d / h);
      b.rbox(c3, w * 0.78, 0.16, d * 0.82, 0, top + 0.03, 0, 0.06);
      for (let i = -2; i <= 2; i++) b.box(CREAM, w * 0.76, 0.022, 0.038, 0, top + 0.112, i * d * 0.13, 0, 0.42, 0);
      b.deco(true);
      b.ball(0x7fc24a, 0.1, 0, -w * 0.24, top + 0.14, 0.14, 1.2, 0.65, 1);
      for (let i = 0; i < 5; i++) b.ball(0xff5a2a, 0.065, 0, 0.14 + (pr(i) - 0.5) * 0.22, top + 0.14, -0.1 + (pr(i + 4) - 0.5) * 0.22);
      break;
    }
    case 'newt': {
      /* Glazed crimson ramen donburi: central noodle mound in broth, with egg, narutomaki, chashu & nori arranged along the bowl edge. */
      const fy = buildBowl(b, c1, c2, 0xe88422, w, h, d, y0);
      b.ball(0xe88422, 0.5, 1, 0, fy + 0.015, 0, w * 0.88, 0.12, d * 0.88);
      b.deco(true);
      /* Compact central ramen noodle nest in the middle of the broth (r < 0.20w) */
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05, rx = Math.cos(a) * w * 0.06, rz = Math.sin(a) * d * 0.06;
        b.torus(c3, 0.12 + (i % 3) * 0.032, 0.042, rx, fy + 0.045 + i * 0.011, rz, H + (i % 2 ? 0.14 : -0.12), 0, a, 10);
      }
      /* Soft-boiled ajitsuke tamago half leaning against the front-right inner rim */
      b.ball(CREAM, 0.18, 1, w * 0.34, fy + 0.08, d * 0.18, 1.12, 0.46, 0.92);
      b.ball(0xff9a1e, 0.095, 0, w * 0.31, fy + 0.12, d * 0.16, 1, 0.62, 1);
      /* Narutomaki fishcake coin leaning against the front-left inner rim */
      b.cyl(CREAM, 0.155, 0.155, 0.044, 10, -w * 0.34, fy + 0.09, d * 0.18, 0.24, 0.4, 0.36);
      b.torus(0xff7a9a, 0.072, 0.018, -w * 0.32, fy + 0.11, d * 0.17, H + 0.24, 0.4, 0.36, 8);
      /* Seared chashu pork slice resting against the right-rear inner rim */
      b.cyl(0xd88862, 0.17, 0.17, 0.045, 10, w * 0.32, fy + 0.08, -d * 0.22, -0.22, -0.3, -0.34);
      b.torus(0x7a3a22, 0.16, 0.02, w * 0.32, fy + 0.085, -d * 0.22, H - 0.22, -0.3, -0.34, 10);
      /* Two crisp nori sheets tucked upright inside the rear-left rim + outer-edge scallion rings */
      for (let i = 0; i < 2; i++) b.box(0x1f2a24, 0.23, 0.32, 0.028, -w * 0.28 + i * 0.13, fy + 0.15, -d * 0.34, -0.34, 0.3 - i * 0.22, 0.14);
      for (const a of [1.25, 1.55, 1.85, -1.25, -1.55]) b.torus(0x5fb844, 0.042, 0.015, Math.cos(a) * w * 0.36, fy + 0.055, Math.sin(a) * d * 0.36, H, 0, 0, 7);
      break;
    }
    case 'salamander': {
      /* Turned olive-wood Caesar salad bowl: tossed central greens, with romaine spears, croutons, tomatoes & parmesan arranged along the rim. */
      const fy = buildBowl(b, c1, 0x9a6c38, 0x6fb04a, w, h, d, y0);
      b.ball(0x6fb04a, 0.5, 1, 0, fy + 0.02, 0, w * 0.88, 0.14, d * 0.88);
      b.deco(true);
      /* Compact central tossed salad mound & Caesar dressing swirl (r < 0.18w) */
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU, r = 0.08 + (i % 2) * 0.05;
        b.ball(i % 2 ? c2 : 0x5ea03a, 0.15, 0, Math.cos(a) * w * r, fy + 0.055 + (i % 2) * 0.015, Math.sin(a) * d * r, 1.35, 0.3, 0.95);
      }
      b.torus(CREAM, w * 0.11, 0.016, 0, fy + 0.078, 0, H, 0, 0, 10);
      /* Crisp romaine heart spear tips fanned radially along the inner wood rim */
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU + 0.22;
        b.rbox(i % 2 ? c2 : 0x5ea03a, 0.34, 0.08, 0.22, Math.cos(a) * w * 0.37, fy + 0.095, Math.sin(a) * d * 0.37, 0.04, Math.sin(a) * -0.32, -a, Math.cos(a) * 0.32);
      }
      /* Golden garlic croutons, halved cherry tomatoes, parmesan curls & lemon wedge tucked around the bowl edge */
      for (let i = 0; i < 4; i++) {
        const a = i * H + 0.45;
        b.cbox(c3, 0.13, 0.095, 0.13, Math.cos(a) * w * 0.33, fy + 0.09, Math.sin(a) * d * 0.33, 0.022, 0.22, a, 0.14);
      }
      for (let i = 0; i < 4; i++) {
        const a = i * H + 1.22;
        b.ball(0xd8442f, 0.088, 0, Math.cos(a) * w * 0.34, fy + 0.085, Math.sin(a) * d * 0.34, 1.05, 0.72, 1.05);
      }
      for (let i = 0; i < 4; i++) {
        const a = i * H + 0.84;
        b.box(CREAM, 0.14, 0.022, 0.065, Math.cos(a) * w * 0.31, fy + 0.105, Math.sin(a) * d * 0.31, 0.2, -a, 0.15);
      }
      b.cyl(0xffe04a, 0.15, 0.15, 0.045, 8, w * 0.39, fy + 0.12, d * 0.16, 0.28, 0.35, H * 0.72);
      break;
    }
    case 'shark': {
      /* Cast-iron shakshuka skillet on a wooden trivet: spiced tomato-pepper sauce, poached eggs, feta & bread dipper. */
      const py = y0 + 0.12;
      b.cyl('woodD', w * 0.38, w * 0.44, 0.14, 14, 0, y0 + 0.06, 0);
      b.lathe(c1, [[0, 0], [w * 0.48, 0], [w * 0.53, h * 0.52], [w * 0.49, h * 0.52], [w * 0.46, h * 0.22], [0, h * 0.2]], 16, 0, py, 0, 0, 0, 0, 1, k);
      const sy2 = py + h * 0.38;
      b.lathe(c2, [[0, 0], [w * 0.48, 0], [w * 0.48, 0.07], [0, 0.07]], 16, 0, sy2, 0, 0, 0, 0, 1, k);
      b.ball(c2, 0.5, 1, 0, sy2 + 0.03, 0, w * 0.9, 0.12, d * 0.9);
      b.deco(true);
      b.sym((s) => b.torus(c1, 0.11, 0.032, s * w * 0.51, py + h * 0.38, 0, H, 0, 0, 8));
      b.box(c1, 0.14, 0.09, 0.76, w * 0.26, py + h * 0.42, -d * 0.5 - 0.28);
      for (const [x, z] of [[-0.28, 0.08], [0.26, -0.08]]) {
        b.ball(c3, 0.25, 1, x, sy2 + 0.06, z, 1.05, 0.25, 0.95);
        b.ball(0xffb41e, 0.115, 0, x, sy2 + 0.11, z, 1, 0.68, 1);
      }
      for (let i = 0; i < 5; i++) { const a = i * 1.25 + 0.3; b.box(CREAM, 0.065, 0.05, 0.065, Math.cos(a) * w * 0.3, sy2 + 0.075, Math.sin(a) * d * 0.28, 0, a, 0); }
      for (let i = 0; i < 5; i++) { const a = i * 1.25 + 0.9; b.ball(0x5fb044, 0.07, 0, Math.cos(a) * w * 0.24, sy2 + 0.078, Math.sin(a) * d * 0.22, 1.4, 0.3, 0.9); }
      b.cbox('crust', 0.26, 0.1, 0.38, -w * 0.36, sy2 + 0.14, -d * 0.28, 0.03, 0.48, -0.42, 0.18);
      break;
    }
    case 'prawn': {
      /* Sizzling terracotta gambas cazuela: central garlic-chili oil sizzle, with four tail-on prawns & baguette dipper perched along the rim. */
      const clay = 0xb85a32, clayD = 0x8a3e20, fy = y0 + h * 0.86;
      b.lathe(clay, [[w * 0.36, 0], [w * 0.5, h * 0.32], [w * 0.51, h * 0.8], [w * 0.53, h * 0.88], [w * 0.45, h * 0.88], [0, h * 0.84]], 16, 0, y0, 0, 0, 0, 0, 1, k);
      b.torus(clayD, w * 0.5, 0.036, 0, y0 + h * 0.86, 0, H, 0, 0, 16);
      b.ball(0xe89a38, 0.5, 1, 0, fy - 0.01, 0, w * 0.9, 0.16, d * 0.9);
      b.deco(true);
      b.sym((s) => b.torus(clayD, 0.11, 0.03, s * w * 0.49, y0 + h * 0.58, 0, 0, H, 0, 8));
      /* Compact central garlic slices & red guindilla chili rings simmering in oil */
      for (let i = 0; i < 5; i++) { const a = i * 1.25; b.cyl(CREAM, 0.058, 0.058, 0.022, 8, Math.cos(a) * w * 0.12, fy + 0.062, Math.sin(a) * d * 0.12); }
      for (let i = 0; i < 3; i++) { const a = i * 2.09 + 0.5; b.torus(0xd8442f, 0.042, 0.015, Math.cos(a) * w * 0.11, fy + 0.068, Math.sin(a) * d * 0.11, H, 0, 0, 7); }
      /* Four plump curled pink prawns perched around the terracotta rim with crimson tails fanning over the lip */
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + 0.58, rx = Math.cos(a) * w * 0.35, rz = Math.sin(a) * d * 0.35;
        b.torus(c1, 0.14, 0.062, rx, fy + 0.085, rz, H + Math.sin(a) * 0.18, 0, a, 9);
        b.torus(c2, 0.14, 0.032, rx, fy + 0.112, rz, H + Math.sin(a) * 0.18, 0, a, 8);
        b.cone(0xd8442f, 0.072, 0.15, 4, Math.cos(a) * w * 0.47, fy + 0.135, Math.sin(a) * d * 0.47, -0.45, -a + H, 0);
      }
      /* Crusty baguette dipper & parsley leaves tucked along the inner rim */
      b.cbox(0xd89a4a, 0.2, 0.085, 0.32, -w * 0.34, fy + 0.12, -d * 0.24, 0.025, 0.45, -0.48, 0.16);
      for (let i = 0; i < 5; i++) { const a = i * 1.25 + 0.2; b.ball(0x4f9a3a, 0.06, 0, Math.cos(a) * w * 0.31, fy + 0.07, Math.sin(a) * d * 0.31, 1.35, 0.3, 0.9); }
      for (let i = 0; i < 6; i++) b.ball(c3, 0.028, 0, Math.cos(i * 1.05) * w * 0.26, fy + 0.065, Math.sin(i * 1.05) * d * 0.26);
      break;
    }
    case 'hamster': {
      /* Crinkled red-and-gold foil chip bag with crimped seals, nacho cheese well & perimeter-fanned tortilla chips. */
      b.lathe(c1, [[w * 0.42, 0], [w * 0.5, h * 0.22], [w * 0.47, h * 0.58], [w * 0.53, h * 0.92], [w * 0.48, h], [0, h * 0.95]], 14, 0, y0, 0, 0, 0, 0, 1, k);
      b.cbox(c2, w * 0.9, 0.07, d * 0.88, 0, y0 + 0.04, 0, 0.02);
      b.lathe(c2, [[w * 0.485, 0], [w * 0.495, h * 0.18], [w * 0.48, h * 0.22]], 14, 0, y0 + h * 0.38, 0, 0, 0, 0, 1, k);
      b.lathe(c3, [[w * 0.51, 0], [w * 0.54, 0.07], [w * 0.49, 0.09]], 14, 0, top - 0.08, 0, 0, 0, 0, 1, k);
      b.ball(c2, 0.5, 1, 0, top - 0.02, 0, w * 0.72, 0.12, d * 0.72);
      b.deco(true);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + 0.2, rr = 0.18 + (i % 2) * 0.04, rad = 0.31 + (i % 2) * 0.04;
        b.cyl(i % 2 ? c2 : c3, rr, rr, 0.042, 3, Math.cos(a) * w * rad, top + 0.05 + rr * 0.34, Math.sin(a) * d * rad, H + Math.sin(a) * 0.36, -a + H, Math.cos(a) * -0.36);
      }
      for (let i = 0; i < 4; i++) { const a = i * H + 0.6; b.cyl(0x4f9a3a, 0.07, 0.07, 0.03, 8, Math.cos(a) * w * 0.2, top + 0.035, Math.sin(a) * d * 0.2); }
      break;
    }
    case 'goose': {
      /* Cold-pressed green juice carafe: wide glass body, botanical wrap label, open lip, lime wheel & bendy straw. */
      b.lathe(c1, [[w * 0.38, 0], [w * 0.49, h * 0.14], [w * 0.49, h * 0.58], [w * 0.26, h * 0.82], [w * 0.24, h * 0.95], [w * 0.29, h], [w * 0.2, h], [0, h * 0.94]], 16, 0, y0, 0, 0, 0, 0, 1, k);
      b.lathe(c2, [[w * 0.5, 0], [w * 0.5, h * 0.28]], 16, 0, y0 + h * 0.22, 0, 0, 0, 0, 1, k);
      b.lathe(c3, [[w * 0.505, 0], [w * 0.505, 0.04]], 16, 0, y0 + h * 0.48, 0, 0, 0, 0, 1, k);
      b.deco(true);
      /* Slotted lime/cucumber wheel perched on the carafe rim + bendy straw inside the neck */
      b.cyl(0x4f9a3a, 0.2, 0.2, 0.045, 12, -w * 0.2, top + 0.04, 0, 0, 0.3, H * 0.75);
      b.cyl(0xdff8b0, 0.16, 0.16, 0.05, 12, -w * 0.2, top + 0.04, 0, 0, 0.3, H * 0.75);
      b.cyl(c2, 0.042, 0.042, 0.48, 8, 0.05, top + 0.16, 0, 0, 0, -0.18);
      b.cyl(c3, 0.044, 0.044, 0.22, 8, 0.16, top + 0.42, 0, 0, 0, -0.78);
      b.ball(c3, 0.13, 0, 0.12, top + 0.02, 0.12, 1.5, 0.3, 0.9);
      break;
    }
    case 'cobra': {
      /* Chilled kappa-maki cucumber roll: ridged cucumber cylinder, pale-green obi sash & arch-hugging slices. */
      b.lathe(c1, [[0, -w * 0.5], [h * 0.47, -w * 0.47], [h * 0.5, 0], [h * 0.47, w * 0.47], [0, w * 0.5]], 16, 0, yc, 0, 0, 0, H, 1, d / h);
      for (const xx of [-0.34, 0, 0.34]) b.lathe(c2, [[h * 0.51, -0.06], [h * 0.51, 0.06]], 16, xx * w, yc, 0, 0, 0, H, 1, d / h);
      b.lathe(c3, [[0, -w * 0.49], [h * 0.34, -w * 0.49], [h * 0.34, w * 0.49], [0, w * 0.49]], 14, 0, yc, 0, 0, 0, H, 1, d / h);
      b.deco(true);
      for (let i = 0; i < 4; i++) {
        const x = (i - 1.5) * w * 0.19, z = (i % 2 ? 0.09 : -0.09), ang = z / (d * 0.5) * 0.45;
        const sy2 = yc + h * 0.5 * Math.sqrt(Math.max(0.2, 1 - (z / (d * 0.5)) ** 2));
        b.cyl(c1, 0.18, 0.18, 0.042, 12, x, sy2 + 0.02, z, ang, 0, 0.12);
        b.cyl(c3, 0.14, 0.14, 0.048, 12, x, sy2 + 0.022, z, ang, 0, 0.12);
      }
      break;
    }
    case 'koala': {
      /* Plump kombu onigiri rice ball: rounded seasoned rice body, crisp dark nori jacket & umeboshi-kelp crown. */
      b.ball(c3, 0.5, 2, 0, yc, 0, w, h, d);
      b.lathe(c1, [[w * 0.36, 0], [w * 0.51, h * 0.24], [w * 0.505, h * 0.58], [w * 0.38, h * 0.68]], 16, 0, y0 + 0.02, 0, 0, 0, 0, 1, k);
      b.lathe(c2, [[w * 0.512, 0], [w * 0.512, 0.05]], 16, 0, y0 + h * 0.42, 0, 0, 0, 0, 1, k);
      b.deco(true);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU, px = Math.cos(a) * w * 0.18, pz = Math.sin(a) * d * 0.18, s = ballAt(w, h, d, yc, px, pz);
        b.ball(i % 2 ? c2 : c1, 0.15, 0, px, s.y + 0.015, pz, 1.4, 0.28, 0.9);
      }
      b.ball(0xd83a4a, 0.15, 1, 0, top - 0.01, 0, 1.1, 0.72, 1.1);
      for (let i = 0; i < 10; i++) {
        const a = i * 0.63 + 0.2, px = Math.cos(a) * w * 0.3, pz = Math.sin(a) * d * 0.3, s = ballAt(w, h, d, yc, px, pz);
        b.ball(0xf2d27a, 0.032, 0, px, s.y + 0.015, pz, 1.4, 0.6, 0.9);
      }
      break;
    }
    case 'gecko': {
      /* Volcanic basalt molcajete salsa bowl: central roasted salsa, with tortilla totopos, avocado, lime & jalapeño arranged along the stone rim. */
      const fy = buildBowl(b, c1, 0x26262c, 0xc83828, w, h, d, y0);
      b.ball(0xc83828, 0.5, 1, 0, fy + 0.02, 0, w * 0.88, 0.14, d * 0.88);
      b.deco(true);
      for (let i = 0; i < 4; i++) { const a = i * H + 0.78; b.ball(c1, 0.12, 0, Math.cos(a) * w * 0.48, y0 + h * 0.68, Math.sin(a) * d * 0.48, 1, 0.9, 1); }
      /* Compact low diced pico de gallo texture in the center of the salsa (r < 0.18w) */
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05 + 0.2, r = 0.08 + (i % 2) * 0.07;
        const col = i % 3 === 0 ? c2 : i % 3 === 1 ? CREAM : c3;
        b.cbox(col, 0.1, 0.065, 0.1, Math.cos(a) * w * r, fy + 0.058, Math.sin(a) * d * r, 0.02, 0.15, a, 0);
      }
      /* Crisp golden tortilla totopos tucked upright along the rear & side rim */
      for (const a of [-0.65, -1.35, -2.05, -2.65]) {
        b.cyl(0xf2b632, 0.18, 0.18, 0.042, 3, Math.cos(a) * w * 0.36, fy + 0.12, Math.sin(a) * d * 0.36, H + Math.sin(a) * 0.34, -a + H, Math.cos(a) * -0.34);
      }
      /* Fanned avocado slices on the front-left rim, lime wedge on the front-right rim, jalapeño coins & basalt pestle */
      for (let i = 0; i < 2; i++) b.ball(c3, 0.15, 0, -w * 0.33 + i * 0.06, fy + 0.085 + i * 0.015, d * 0.18 - i * 0.08, 1.35, 0.34, 0.72);
      b.cyl(0x4f9a3a, 0.17, 0.17, 0.048, 8, w * 0.35, fy + 0.1, d * 0.16, 0.3, 0.4, H * 0.7);
      b.cyl(0xdff8b0, 0.135, 0.135, 0.052, 8, w * 0.35, fy + 0.1, d * 0.16, 0.3, 0.4, H * 0.7);
      for (const a of [0.95, 2.15]) {
        b.torus(0x3f8a32, 0.058, 0.018, Math.cos(a) * w * 0.34, fy + 0.075, Math.sin(a) * d * 0.34, H, 0, 0, 8);
      }
      b.lathe(0x2a2a32, [[0.055, 0], [0.085, 0.08], [0.065, 0.28], [0.05, 0.34], [0, 0.36]], 8, w * 0.34, fy + 0.06, -d * 0.18, -0.42, 0, -0.48);
      break;
    }
    case 'penguin': {
      /* Four fluffy buttermilk pancakes with radial maple-syrup drips, glossy syrup pool, berries & double butter. */
      for (let i = 0; i < 4; i++) {
        const ly = y0 + i * (h / 4), rw = w * (0.5 - i * 0.012);
        b.lathe(c1, [[0, 0], [rw, 0.02], [rw * 1.04, h / 8], [rw, h / 4 - 0.02], [0, h / 4]], 16, 0, ly, 0, 0, 0, 0, 1, k);
        b.torus(CREAM, rw * 0.99, 0.022, 0, ly + h / 8, 0, H, 0, 0, 16);
      }
      b.lathe(0x8a4a1c, [[0, 0], [w * 0.42, 0], [w * 0.42, 0.035], [0, 0.035]], 16, 0, top - 0.01, 0, 0, 0, 0, 1, k);
      roundDrips(b, 0x8a4a1c, w * 0.46, d * 0.46, top - 0.01, 9, 3);
      b.deco(true);
      b.cbox(c3, 0.28, 0.08, 0.24, 0.08, top + 0.05, 0.04, 0.025, 0, 0.35, 0);
      b.cbox(c3, 0.22, 0.07, 0.2, -0.1, top + 0.09, -0.05, 0.02, 0, -0.2, 0);
      for (let i = 0; i < 4; i++) b.ball(0x4a3c8c, 0.065, 0, -0.22 + i * 0.09, top + 0.055, 0.18 - (i % 2) * 0.1);
      break;
    }
    case 'python': {
      /* Twisted Bavarian lye pretzel knot: plump mahogany loop, arched heart crown, crossed arms & coarse salt. */
      b.torus(c1, w * 0.35, 0.22, 0, y0 + 0.24, 0, H, 0, 0, 16);
      b.torus(c2, w * 0.33, 0.19, 0, y0 + 0.56, -0.02, H + 0.16, 0, 0, 16);
      b.sym((s) => {
        b.torus(c1, w * 0.22, 0.15, s * w * 0.15, y0 + h * 0.78, 0.03, H - 0.28, s * 0.25, 0, 12);
        b.cyl(c2, 0.11, 0.12, 0.62, 8, s * 0.06, y0 + h * 0.66, 0.06, 0.2, 0, s * 0.68);
      });
      b.cyl(c2, w * 0.24, w * 0.28, h * 0.55, 10, 0, y0 + h * 0.42, 0);
      b.deco(true);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TAU, r = i % 2 ? w * 0.35 : w * 0.26, sy2 = i % 2 ? y0 + 0.45 : y0 + 0.76;
        b.box(c3, 0.055, 0.038, 0.055, Math.cos(a) * r, sy2, Math.sin(a) * r * k, 0, a, 0);
      }
      break;
    }
    case 'crab': {
      /* Braised copper seafood-curry pot: brass handles, glossy golden curry roux, cream swirl & red crab claw. */
      const fy = buildBowl(b, c1, 0xd8a040, c2, w, h, d, y0);
      b.ball(c2, 0.5, 1, 0, fy + 0.02, 0, w * 0.88, 0.14, d * 0.88);
      b.torus(c3, w * 0.22, 0.028, 0.04, fy + 0.075, 0, H, 0, 0, 12);
      b.deco(true);
      b.sym((s) => b.torus(0xd8a040, 0.11, 0.03, s * w * 0.49, y0 + h * 0.62, 0, 0, H, 0, 8));
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9 + 0.2, r = 0.15 + (i % 3) * 0.09;
        b.cbox(i % 2 ? c3 : 0xd85a28, 0.13, 0.09, 0.13, Math.cos(a) * w * r, fy + 0.08, Math.sin(a) * d * r, 0.025, 0.2, a, 0);
      }
      b.cone(0xd83828, 0.105, 0.28, 6, -w * 0.32, fy + 0.16, -d * 0.2, -0.5, 0.35, 0.48);
      b.cone(0xd83828, 0.072, 0.2, 5, -w * 0.22, fy + 0.13, -d * 0.28, -0.38, 0.35, 0.12);
      for (let i = 0; i < 4; i++) b.ball(0x5fb044, 0.075, 0, 0.16 + (i - 1.5) * 0.1, fy + 0.09, (i % 2 ? 0.12 : -0.1), 1.4, 0.3, 0.9);
      break;
    }
    case 'porcupine': {
      /* Flared red-and-cream vertical-striped cinema popcorn tub brimming with domed buttered popcorn. */
      const rBot = w * 0.38, rTop = w * 0.5;
      b.cyl(c2, rTop, rBot, h * 0.88, 16, 0, y0 + h * 0.44, 0);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        b.cbox(c1, 0.13, h * 0.86, 0.06, Math.cos(a) * (rBot + rTop) * 0.49, y0 + h * 0.44, Math.sin(a) * (rBot + rTop) * 0.49 * k, 0.015, 0, -a + H, (rTop - rBot) / h * (Math.cos(a) >= 0 ? -0.3 : 0.3));
      }
      b.torus(0xffd84a, rTop * 1.01, 0.036, 0, y0 + h * 0.88, 0, H, 0, 0, 16);
      const py = y0 + h * 0.86;
      b.ball(c3, w * 0.44, 1, 0, py + 0.04, 0, 1, 0.42, k);
      b.deco(true);
      for (let i = 0; i < 18; i++) {
        const a = i * 2.399, r = Math.sqrt((i + 0.4) / 18) * 0.38, lift = (1 - (r / 0.42) ** 2) * 0.24;
        b.ball(i % 3 === 0 ? c2 : c3, 0.125 + (i % 2) * 0.025, 0, Math.cos(a) * w * r, py + 0.06 + lift, Math.sin(a) * d * r);
      }
      break;
    }
    case 'yeti': {
      /* Wide pastel-blue frozen-yogurt cup with tall piped soft-serve swirl spire, berry coulis & wafer. */
      const cupH = h * 0.54, rTop = w * 0.48, rBot = w * 0.38;
      b.cyl(c1, rTop, rBot, cupH, 16, 0, y0 + cupH * 0.5, 0);
      b.cyl(c3, rTop * 0.99, rBot * 1.04, cupH * 0.34, 16, 0, y0 + cupH * 0.48, 0);
      b.torus(c2, rTop * 1.02, 0.042, 0, y0 + cupH, 0, H, 0, 0, 16);
      const sy2 = y0 + cupH;
      for (let i = 0; i < 3; i++) {
        const rr = w * (0.36 - i * 0.075), yy = sy2 + 0.06 + i * 0.15;
        b.torus(i % 2 ? c2 : c1, rr * 0.62, rr * 0.44, (i % 2 ? 0.02 : -0.02), yy, 0, H + 0.08, 0, 0, 14);
      }
      roundDrips(b, c3, w * 0.36, d * 0.36, sy2 + 0.22, 6, 2);
      b.deco(true);
      b.torus(c2, w * 0.13, w * 0.09, -0.01, sy2 + 0.5, 0, H + 0.08, 0, 0, 12);
      b.cone(c2, 0.15, 0.25, 8, 0.02, sy2 + 0.66, 0, 0, 0, -0.22);
      b.ball(c3, 0.11, 0, -w * 0.22, sy2 + 0.16, 0.14);
      b.ball(0x5a3e9a, 0.08, 0, w * 0.2, sy2 + 0.14, 0.16);
      b.cbox(0xe6ac62, 0.22, 0.34, 0.04, -w * 0.22, sy2 + 0.32, -0.14, 0.015, -0.2, 0.3, 0.35);
      break;
    }
    case 'dodo': {
      /* Plump strawberry-iced ring donut: golden yeast ring, scalloped pink icing cap & glaze-hugging sprinkles. */
      const R = w * 0.31, T = 0.3;
      b.torus(c1, R, T, 0, y0 + 0.32, 0, H, 0, 0, 18);
      b.torus(c1, R * 0.94, T * 0.88, 0, y0 + 0.68, 0, H, 0, 0, 18);
      b.torus(c2, R * 0.95, T * 0.72, 0, y0 + 0.78, 0, H, 0, 0, 18);
      b.cyl(c1, R * 0.65, R * 0.72, 0.48, 12, 0, y0 + 0.46, 0);
      roundDrips(b, c2, (R + T * 0.78), (R + T * 0.78) * k, y0 + 0.74, 10, 4);
      b.deco(true);
      const cols = [c3, 0xffe066, 0x6fd0ff, 0x8dff6a];
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU + 0.15, rr = R * (0.78 + (i % 3) * 0.14);
        b.box(cols[i % 4], 0.085, 0.03, 0.038, Math.cos(a) * rr, y0 + 0.99 - Math.abs(i % 3 - 1) * 0.03, Math.sin(a) * rr, 0, a + 0.6, 0);
      }
      break;
    }
    case 'hare': {
      /* Dimpled golden rosemary-olive-oil focaccia loaf with baked side crust, cherry tomatoes, olives & herb sprigs. */
      b.cbox(c2, w * 0.96, h * 0.34, d * 0.92, 0, y0 + h * 0.18, 0, 0.07);
      b.cbox(c1, w * 0.98, h * 0.68, d * 0.94, 0, y0 + h * 0.62, 0, 0.09);
      const fy = y0 + h * 0.96;
      for (let i = 0; i < 6; i++) {
        const x = ((i % 3) - 1) * w * 0.25, z = (i < 3 ? -0.18 : 0.18) * d;
        b.ball(i % 2 ? 0xd8442f : 0x2e2a32, 0.085, 0, x, fy + 0.01, z, 1.1, 0.55, 1.1);
      }
      for (let i = 0; i < 7; i++) {
        const a = i * 0.92, r = 0.12 + (i % 2) * 0.15;
        b.ball(c3, 0.13, 0, Math.cos(a) * w * r, fy + 0.03, Math.sin(a) * d * r, 1.8, 0.24, 0.55);
      }
      for (let i = 0; i < 8; i++) b.box(CREAM, 0.04, 0.025, 0.04, (pr(i) - 0.5) * w * 0.68, fy + 0.02, (pr(i + 6) - 0.5) * d * 0.64);
      break;
    }
    case 'mantis': {
      /* Ribbed honeydew/cantaloupe melon with 8 longitudinal rind ribs, coral-flesh crown scoop & normal-tilted mint. */
      b.ball(c1, 0.5, 2, 0, yc, 0, w, h, d);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        b.torus(c2, h * 0.48, 0.028, 0, yc, 0, 0, a, 0, 16);
      }
      b.lathe(c3, [[0, 0], [w * 0.28, 0.02], [w * 0.3, 0.08], [0, 0.09]], 14, 0, top - 0.08, 0, 0, 0, 0, 1, k);
      b.deco(true);
      for (let i = 0; i < 3; i++) { const a = i * 2.1; b.ball(c3, 0.11, 1, Math.cos(a) * 0.11, top + 0.04, Math.sin(a) * 0.11); }
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU + 0.3, px = Math.cos(a) * w * 0.24, pz = Math.sin(a) * d * 0.24, s = ballAt(w, h, d, yc, px, pz);
        b.ball(c2, 0.14, 0, px, s.y + 0.02, pz, 1.5, 0.25, 0.85);
      }
      break;
    }
    case 'caterpillar': {
      /* Two thick pan-seared golden panko crab cakes with lump crab flecks, remoulade swirl & yellow lemon wedge. */
      for (let i = 0; i < 2; i++) {
        const ly = y0 + i * (h * 0.46), ox = i ? 0.03 : -0.02, rw = w * (0.5 - i * 0.03);
        b.lathe(c1, [[rw * 0.86, 0], [rw, h * 0.12], [rw * 1.02, h * 0.32], [rw * 0.88, h * 0.44], [0, h * 0.46]], 16, ox, ly, 0, 0, 0, 0, 1, k);
        b.lathe(c2, [[0, 0], [rw * 0.84, 0], [rw * 0.84, 0.04], [0, 0.04]], 14, ox, ly + h * 0.43, 0, 0, 0, 0, 1, k);
        b.deco(true);
        for (let j = 0; j < 8; j++) { const a = (j / 8) * TAU + i * 0.4; b.ball(j % 2 ? c3 : 0x5fb044, 0.048, 0, ox + Math.cos(a) * rw * 0.96, ly + h * 0.22, Math.sin(a) * rw * 0.96 * k); }
        b.deco(false);
      }
      const fy = y0 + h * 0.92;
      b.deco(true);
      b.ball(c3, 0.24, 1, -0.06, fy + 0.05, 0.04, 1.1, 0.55, 1.1);
      b.cyl(0xffe04a, 0.2, 0.2, 0.08, 8, 0.18, fy + 0.1, -0.06, 0.35, 0.4, H * 0.65);
      for (let i = 0; i < 3; i++) b.ball(0x5fb044, 0.09, 0, -0.18 + i * 0.08, fy + 0.11, -0.12, 1.4, 0.28, 0.85);
      break;
    }
    case 'chameleon': {
      /* Glazed Korean onggi / glass kimchi ferment crock with tied neck cord, chili brine band & napa cabbage top. */
      b.lathe(c1, [[w * 0.36, 0], [w * 0.51, h * 0.3], [w * 0.52, h * 0.64], [w * 0.4, h * 0.86], [w * 0.45, h * 0.96], [w * 0.36, h], [0, h * 0.92]], 16, 0, y0, 0, 0, 0, 0, 1, k);
      b.lathe(c2, [[w * 0.522, 0], [w * 0.525, h * 0.36], [w * 0.46, h * 0.48]], 16, 0, y0 + h * 0.24, 0, 0, 0, 0, 1, k);
      b.torus(0x9a6c38, w * 0.42, 0.042, 0, y0 + h * 0.86, 0, H, 0, 0, 14);
      const fy = y0 + h * 0.92;
      b.deco(true);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU, r = 0.12 + (i % 2) * 0.08;
        b.cbox(i % 2 ? c2 : c3, 0.16, 0.11, 0.12, Math.cos(a) * w * r, fy + 0.05, Math.sin(a) * d * r, 0.025, 0.3, a, 0);
      }
      for (let i = 0; i < 4; i++) b.cyl(0x5fb044, 0.025, 0.025, 0.24, 5, (i - 1.5) * 0.09, fy + 0.11, 0, 0.35, i * 0.6, 0.25);
      break;
    }
    case 'walrus': {
      /* Crispy Belgian waffle slab with flush recessed pockets, pooled maple syrup, melting butter & pearl sugar. */
      b.cbox(c1, w * 0.96, h * 0.94, d * 0.9, 0, yc, 0, 0.08);
      b.cbox(c2, w * 0.78, h * 0.74, d * 0.94, 0, yc, 0, 0.04);
      for (let i = -1; i <= 1; i++) {
        b.box(c1, 0.07, h * 0.76, d * 0.96, i * w * 0.22, yc, 0);
        b.box(c1, w * 0.8, 0.07, d * 0.96, 0, yc + i * h * 0.22, 0);
      }
      const fy = y0 + h * 0.94;
      b.cbox(c3, w * 0.68, 0.05, d * 0.64, 0, fy + 0.02, 0, 0.02);
      b.cbox(0xffd84a, 0.32, 0.09, 0.28, 0.12, fy + 0.07, 0.04, 0.025, 0, 0.35, 0);
      roundDrips(b, c3, w * 0.42, d * 0.38, fy + 0.01, 6, 5);
      break;
    }
    case 'armadillo': {
      /* Steamed xiaolongbao soup dumpling on bamboo steamer rim with 14 dome-hugging pleats & ginger strips. */
      b.cyl('wood', w * 0.48, w * 0.46, 0.2, 16, 0, y0 + 0.1, 0);
      b.torus('woodD', w * 0.49, 0.036, 0, y0 + 0.18, 0, H, 0, 0, 16);
      const dy = y0 + 0.18, dh = h * 0.86;
      b.lathe(c1, [[w * 0.46, 0], [w * 0.48, dh * 0.24], [w * 0.38, dh * 0.62], [w * 0.18, dh * 0.9], [0, dh]], 16, 0, dy, 0, 0, 0, 0, 1, k);
      b.deco(true);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        b.cbox(c3, 0.075, 0.09, 0.34, Math.cos(a) * w * 0.22, dy + dh * 0.76, Math.sin(a) * d * 0.22, 0.025, 0.58, -a + H + 0.22, 0);
      }
      b.torus(c1, 0.1, 0.045, 0, dy + dh * 0.96, 0, H, 0, 0, 10);
      for (let i = 0; i < 4; i++) b.box(0xf5d26a, 0.03, 0.025, 0.18, (i - 1.5) * 0.06, dy + dh * 0.98, 0.04, 0.1, i * 0.4, 0);
      break;
    }
    case 'lynx': {
      /* Fluted lemon meringue tart: buttery shortcrust shell & sunny lemon-curd main body, framed by a perimeter crown
         of seamless piped toasted-meringue kisses (`deco`) so base & Tier 1-3 toppings rest on the curd, never on peaks. */
      b.lathe(c2, [[w * 0.41, 0], [w * 0.49, 0.14], [w * 0.51, 0.28], [w * 0.45, 0.28], [0, 0.2]], 18, 0, y0, 0, 0, 0, 0, 1, k);
      roundFrill(b, c2, w * 0.49, d * 0.49, y0 + 0.26, 18, 0.16);
      const dy = y0 + 0.2, dh = h * 0.7;
      b.ball(c1, 0.5, 2, 0, dy + dh * 0.14, 0, w * 0.94, dh * 1.24, d * 0.94);
      b.deco(true);
      const kiss = [[0, -0.04], [0.135, 0.0], [0.14, 0.06], [0.092, 0.14], [0.042, 0.21], [0, 0.25]];
      const tip = [[0.062, 0.175], [0.038, 0.22], [0, 0.265]];
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU + 0.15, px = Math.cos(a) * w * 0.32, pz = Math.sin(a) * d * 0.32;
        const s = ballAt(w * 0.94, dh * 1.24, d * 0.94, dy + dh * 0.14, px, pz);
        b.lathe(c3, kiss, 9, px, s.y - 0.01, pz, s.rx * 0.55, 0, s.rz * 0.55);
        b.lathe(0xd88832, tip, 8, px, s.y - 0.01, pz, s.rx * 0.55, 0, s.rz * 0.55);
      }
      /* Sunny center lemon-zest curl & mint leaf seated directly on the smooth lemon-curd crown */
      const cTop = dy + dh * 0.76;
      b.torus(0xffe44a, 0.085, 0.024, 0.02, cTop + 0.02, 0.02, H - 0.35, 0.4, 0, 10);
      b.ball(0x5fb044, 0.09, 0, -0.08, cTop + 0.015, -0.04, 1.5, 0.28, 0.85);
      break;
    }
    case 'otter': {
      /* Pastel-striped saltwater taffy roll with inward-pointing pleated wax-paper twist fans at both ends. */
      const cw = w * 0.82;
      b.lathe(c1, [[0, -cw * 0.5], [h * 0.46, -cw * 0.46], [h * 0.5, 0], [h * 0.46, cw * 0.46], [0, cw * 0.5]], 16, 0, yc, 0, 0, 0, H, 1, d / h);
      for (const xx of [-0.22, 0.22]) b.lathe(c2, [[h * 0.51, -0.07], [h * 0.51, 0.07]], 16, xx * cw, yc, 0, 0, 0, H, 1, d / h);
      b.lathe(c3, [[h * 0.515, -0.06], [h * 0.515, 0.06]], 16, 0, yc, 0, 0, 0, H, 1, d / h);
      b.deco(true);
      b.sym((s) => {
        b.torus(c3, 0.15, 0.042, s * cw * 0.5, yc, 0, 0, H, 0, 10);
        b.cone(c2, 0.26, 0.3, 8, s * (cw * 0.5 + 0.13), yc, 0, 0, 0, -s * H);
        b.cone(c3, 0.2, 0.26, 8, s * (cw * 0.5 + 0.15), yc, 0.02, 0.12, 0, -s * H);
      });
      break;
    }
    case 'sheep': {
      /* Crispy coconut-crusted shrimp puff: golden fried base, hemisphere-hugging coconut shreds & curled shrimp tail. */
      b.ball(0xe09a48, 0.5, 2, 0, yc, 0, w, h, d);
      b.deco(true);
      for (let i = 0; i < 20; i++) {
        const a = i * 2.399, r = Math.sqrt((i + 0.3) / 20) * 0.44;
        const px = Math.cos(a) * w * r, pz = Math.sin(a) * d * r, s = ballAt(w, h, d, yc, px, pz);
        b.ball(i % 4 === 0 ? 0xe8c490 : c1, 0.15, 0, px, s.y + 0.01, pz, 1.15, 0.65, 1.15);
      }
      /* Curled pink jumbo shrimp tail crest & sweet-chili glaze */
      b.torus(c3, 0.2, 0.095, 0, top + 0.04, -0.06, 0, H, 0.4, 10);
      b.sym((s) => b.cone(0xff6a52, 0.075, 0.2, 4, s * 0.07, top + 0.2, -0.22, -0.7, s * 0.25, 0));
      break;
    }
    case 'kraken': {
      /* Flaky French crescent croissant: 7 graduated golden laminated segments arched around a buttery core. */
      b.ball(c1, 0.5, 1, 0, yc - 0.04, 0.02, w * 0.86, h * 0.78, d * 0.82);
      const N = 7;
      for (let i = 0; i < N; i++) {
        const u = (i / (N - 1)) * 2 - 1, ang = u * 1.18, sc = 1 - Math.abs(u) * 0.46;
        const px = Math.sin(ang) * w * 0.34, pz = Math.cos(ang) * d * 0.16 - 0.04, py = yc + (1 - u * u) * h * 0.18;
        b.ball(i % 2 ? c2 : c1, 0.36 * sc + 0.1, 1, px, py, pz, 0.95, 0.92, 1.25);
        b.deco(true);
        b.torus(0xfff0c0, (0.31 * sc + 0.08), 0.028, px, py + 0.02, pz, 0.2, ang, H * 0.3, 12);
        b.deco(false);
      }
      b.deco(true);
      b.sym((s) => b.cone(c2, 0.13, 0.26, 7, s * w * 0.44, yc - 0.08, -d * 0.22, -H * 0.7, s * 0.5, 0));
      break;
    }
    case 'fox': {
      /* Folded golden-vanilla fortune cookie: two pinched crescent lobes, toasted rim crease & fortune paper slip. */
      b.sym((s) => {
        b.ball(c1, 0.5, 2, s * w * 0.12, yc, 0.02, w * 0.76, h * 0.94, d * 0.9);
        b.torus(c2, h * 0.42, 0.048, s * w * 0.22, yc + 0.04, 0.04, 0.25, s * 0.35, 0, 14);
      });
      b.cbox(c2, 0.14, h * 0.62, d * 0.78, 0, yc + 0.08, -0.02, 0.04);
      b.deco(true);
      /* Crisp white paper fortune slip emerging from the corner fold */
      b.box(c3, 0.48, 0.026, 0.15, w * 0.34, yc + h * 0.28, 0.14, 0.18, -0.35, 0.28);
      b.box(0xd8442f, 0.3, 0.03, 0.025, w * 0.36, yc + h * 0.295, 0.14, 0.18, -0.35, 0.28);
      break;
    }
    case 'mammoth': {
      /* Pink ichigo sakuramochi: pillowy rice-cake dome, veined green cherry-leaf wrap, flush flour & strawberry crown. */
      b.ball(c1, 0.5, 2, 0, yc, 0, w, h, d);
      b.lathe(0x5fa448, [[w * 0.34, 0], [w * 0.51, h * 0.22], [w * 0.49, h * 0.52], [w * 0.3, h * 0.64]], 16, 0, y0 + 0.03, 0, 0, 0, 0, 1, k);
      for (let i = -2; i <= 2; i++) b.torus(0x468234, w * 0.49, 0.02, 0, y0 + h * (0.28 + i * 0.06), 0, H + 0.1, 0, 0, 14);
      b.deco(true);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU + 0.2, px = Math.cos(a) * w * 0.26, pz = Math.sin(a) * d * 0.26, s = ballAt(w, h, d, yc, px, pz);
        b.ball(c2, 0.065, 0, px, s.y + 0.008, pz, 1.5, 0.32, 1.5);
      }
      b.ball(c2, 0.24, 1, 0, top - 0.02, 0, 1.15, 0.42, 1.15);
      b.cone(0xd8323c, 0.16, 0.26, 8, 0, top + 0.1, 0);
      for (let i = 0; i < 4; i++) { const a = i * H + 0.4; b.ball(c3, 0.065, 0, Math.cos(a) * 0.1, top + 0.02, Math.sin(a) * 0.1, 1.4, 0.3, 0.8); }
      break;
    }
    case 'golem': {
      /* Iced gingerbread cookie slab: flush royal-icing scallops, candy-cane flank pillars & side-flanked gumdrops. */
      const sd = d * 0.78;
      b.cbox(c1, w * 0.94, h * 0.94, sd, 0, yc, 0, 0.08);
      b.cbox(c2, w * 0.76, 0.05, sd * 0.72, 0, y0 + h * 0.95, 0, 0.02);
      for (let i = -3; i <= 3; i++) b.ball(c2, 0.075, 0, i * w * 0.12, y0 + h * 0.92, sd * 0.46, 1.2, 0.7, 0.6);
      b.sym((s) => {
        for (let i = 0; i < 5; i++) b.cyl(i % 2 ? 0xd8442f : c2, 0.055, 0.055, h * 0.16, 8, s * w * 0.44, y0 + h * (0.18 + i * 0.16), sd * 0.42);
        for (let i = 0; i < 3; i++) b.ball([c3, 0x6fd0ff, 0x8dff6a][i], 0.085, 0, s * w * 0.27, y0 + h * (0.3 + i * 0.22), sd * 0.49, 1, 1, 0.65);
      });
      break;
    }
    case 'oyster': {
      /* Fluted pearlescent oyster shell coupe: central shaved-ice bed, with glowing pink pearl, kelp, glacier shards & lemon arranged along the rim. */
      const fy = buildBowl(b, c1, c2, 0xd8f2ff, w, h, d, y0);
      b.ball(0xd8f2ff, 0.5, 1, 0, fy + 0.02, 0, w * 0.88, 0.14, d * 0.88);
      b.deco(true);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        b.cone(c2, 0.09, h * 0.72, 5, Math.cos(a) * w * 0.47, y0 + h * 0.44, Math.sin(a) * d * 0.47, Math.PI, -a, 0);
      }
      /* Compact central shaved-ice granita mound (r < 0.16w) */
      for (let i = 0; i < 4; i++) {
        const a = i * H + 0.4;
        b.cone(0xb6e8fc, 0.11, 0.14, 4, Math.cos(a) * w * 0.1, fy + 0.065, Math.sin(a) * d * 0.1, 0.15, a, 0);
      }
      /* Prized glowing pink pearl on a dark kelp cushion nestled against the front-right scalloped rim */
      b.ball(0x285a48, 0.22, 1, w * 0.29, fy + 0.06, d * 0.18, 1.3, 0.28, 1.15);
      b.gball(0xffb4d2, 1.12, 0.185, 2, w * 0.29, fy + 0.16, d * 0.18);
      /* Faceted glacier ice shards & sea-grape fronds leaning outward around the rear & left shell rim + lemon wheel */
      for (const a of [-0.55, -1.25, -1.95, -2.65, 2.55]) {
        b.cone(0x9ee0f8, 0.13, 0.23, 4, Math.cos(a) * w * 0.35, fy + 0.1, Math.sin(a) * d * 0.35, Math.sin(a) * -0.28, -a + H, Math.cos(a) * 0.28);
      }
      b.cyl(0xffe04a, 0.16, 0.16, 0.042, 10, -w * 0.36, fy + 0.11, d * 0.18, 0.26, -0.35, -H * 0.72);
      b.cyl(CREAM, 0.125, 0.125, 0.046, 10, -w * 0.36, fy + 0.11, d * 0.18, 0.26, -0.35, -H * 0.72);
      for (let i = 0; i < 3; i++) b.ball(0x3da87a, 0.065, 0, w * (0.28 - i * 0.06), fy + 0.08 + i * 0.015, -d * (0.22 + i * 0.04));
      break;
    }
    case 'goat': {
      /* Dark-chocolate-dipped honey-oat granola bar packed with cranberries, green pepitas & glossy honey drizzle. */
      const sd = d * 0.88;
      b.cbox(0x52301c, w * 0.96, h * 0.38, sd * 1.02, 0, y0 + h * 0.19, 0, 0.07);
      b.cbox(c1, w * 0.94, h * 0.68, sd, 0, y0 + h * 0.63, 0, 0.08);
      const fy = y0 + h * 0.96;
      for (let i = -2; i <= 2; i++) b.box(0xe8a838, w * 0.82, 0.025, 0.045, 0, fy + 0.015, i * sd * 0.15, 0, 0.38, 0);
      for (let i = 0; i < 12; i++) {
        const x = (pr(i) - 0.5) * w * 0.72, z = (pr(i + 7) - 0.5) * sd * 0.68;
        const col = i % 3 === 0 ? c3 : i % 3 === 1 ? 0x7fc24a : CREAM;
        b.ball(col, 0.065, 0, x, fy + 0.025, z, 1.3, 0.55, 0.9);
      }
      break;
    }
    case 'viper': {
      /* Two-phase olive-oil & aged-balsamic glass cruet with natural cork, angled metal pour spout & herb sprig. */
      b.lathe(c2, [[w * 0.38, 0], [w * 0.49, h * 0.14], [w * 0.49, h * 0.42], [0, h * 0.42]], 16, 0, y0, 0, 0, 0, 0, 1, k);
      b.lathe(c1, [[w * 0.49, 0], [w * 0.47, h * 0.22], [w * 0.22, h * 0.44], [w * 0.19, h * 0.58], [0, h * 0.58]], 16, 0, y0 + h * 0.42, 0, 0, 0, 0, 1, k);
      b.deco(true);
      b.torus(0x9a6c38, w * 0.22, 0.032, 0, top - 0.06, 0, H, 0, 0, 12);
      b.cyl(0xc89a5a, w * 0.17, w * 0.15, 0.12, 10, 0, top + 0.05, 0);
      b.cyl(c3, 0.038, 0.048, 0.24, 8, 0.05, top + 0.18, 0, 0, 0, -0.45);
      b.ball(0x5fb044, 0.14, 0, -w * 0.24, top - 0.12, 0.12, 1.5, 0.28, 0.85);
      break;
    }
    default: {
      b.cbox(c1, w, h, d, 0, yc, 0, 0.1);
      break;
    }
  }
  b.deco(false);
}
