// @ts-check
// The Orders screen's level picture, second pass (ui/orders.js levelPreview draws the footprint and the marks).
// planTexture works on the picture's pixels before they are put on the canvas: paving joints, a lit and a shaded
// shore, shoreline rings on water, roof blocks for a town edge, contour lines for a drop, dotted quarter boundaries.
// planGlyphs then stamps small drawn signs: the centrepiece, one sign per quarter, the lanes between them, the
// narrow places, and a scatter of trees (war: wreckage). Everything comes from the shape the level is built from
// (game/world-shapes.js makeShape: prims, districts, gates, stages), so it needs no level to be loaded.
// Nothing here runs during a mission.

const hash = (a, b, s) => { let n = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(s | 0, 1274126177)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };

/** @type {Int8Array | null} */
let did = null;

/**
 * @param {{ d: Uint8ClampedArray, land: Uint8Array, sdv: Float32Array, N: number, R: number, S: any, P: any, ti: number, seed: number }} o
 */
export function planTexture(o) {
  const { d, land, sdv, N, R, S, P, ti, seed } = o, D = S.districts || [], inv = (2 * R) / N;
  if (!did || did.length !== N * N) did = new Int8Array(N * N);
  did.fill(0);
  const mul = (q, k) => { const i = q * 4; d[i] = d[i] * k; d[i + 1] = d[i + 1] * k; d[i + 2] = d[i + 2] * k; };
  const set = (q, c, k) => { const i = q * 4; d[i] = c[0] * k; d[i + 1] = c[1] * k; d[i + 2] = c[2] * k; };
  const mix = (q, c, a) => { const i = q * 4; d[i] += (c[0] - d[i]) * a; d[i + 1] += (c[1] - d[i + 1]) * a; d[i + 2] += (c[2] - d[i + 2]) * a; };
  const edge = S.edge || 'town';
  for (let j = 0; j < N; j++) {
    const z = (j + 0.5) * inv - R;
    for (let i = 0; i < N; i++) {
      const q = j * N + i, lk = land[q], dd = -sdv[q];
      if (lk === 1) {
        const x = (i + 0.5) * inv - R;
        for (let n = 0; n < D.length; n++) { const dq = D[n], dx = x - dq.x, dz = z - dq.z; if (dx * dx + dz * dz < dq.r * dq.r) { did[q] = n + 1; break; } }
        if ((j & 3) === 0 || ((i + ((j >> 2) & 1) * 3) % 6) === 0) mul(q, ti ? 1.09 : 0.955); // paving joints
        const below = j < N - 2 ? land[q + N] && land[q + 2 * N] : 1, above = j > 0 ? land[q - N] : 1;
        if (!below) mul(q, ti ? 0.62 : 0.8); else if (!above) mul(q, ti ? 1.3 : 1.05); // a shaded and a lit shore
      } else if (lk === 0 && q > N && q < N * (N - 1)) {
        if (edge === 'water') {
          if (dd > 2.5 && dd < 22 && (dd % 6.5) < 1.15) mix(q, P.paper, ti ? 0.1 : 0.4); // shoreline rings
          else if (dd >= 22 && (i + (j >> 2) * 5) % 9 < 3 && j % 4 === 1) mix(q, P.paper, ti ? 0.07 : 0.3); // open-water ticks
        } else if (edge === 'town') {
          if (dd > 2.5) { // roof blocks with streets between them
            const bi = i % 6, bj = j % 6;
            if (bi === 5 || bj === 5) set(q, P.town, ti ? 0.7 : 0.9);
            else { const h = hash((i / 6) | 0, (j / 6) | 0, seed); set(q, h < 0.6 ? P.roof : P.town, (bj === 1 ? 1.1 : bj === 4 ? 0.84 : 1) * (h < 0.3 ? 0.93 : 1.03)); }
          }
        } else if (dd < 1.6) mul(q, ti ? 1.6 : 1.22); // the lip of the drop
        else if ((dd % 5) < 1) mul(q, 0.78); // contour lines going down
      }
    }
  }
  // quarter boundaries: a dotted line where one quarter meets another or the open ground
  for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
    const q = j * N + i; if (land[q] !== 1 || ((i + j) & 1)) continue;
    if ((land[q + 1] === 1 && did[q + 1] !== did[q]) || (land[q + N] === 1 && did[q + N] !== did[q])) mix(q, P.line, ti ? 0.5 : 0.45);
  }
}

// small signs, drawn pixel by pixel: '#' ink, 'a' / 'b' the sign's two colours, 'w' paper, anything else nothing
const SIGNS = [
  { // market
    centre: ['....#....', '...#a#...', '.###a###.', '.#aaaaa#.', '..#aaa#..', '.#aa#aa#.', '.##...##.'],
    list: [
      ['.#####.', '#ababa#', '#babab#', '.#...#.', '.#www#.', '.#####.'], // a stall
      ['...#...', '..#a#..', '.#aaa#.', '#######', '.#w#w#.', '.#####.'], // a house
      ['...#...', '..#w#..', '.#####.', '#bbbbb#', '.#####.'], // a fountain
      ['...#...', '..#a#..', '..#w#..', '.#awa#.', '#awawa#', '#######'], // a tent
    ],
    bit: ['.##.', '#cc#', '#cc#', '.##.', '.#..'], // a tree
  },
  { // war
    centre: ['...#...', '..#a#..', '.#awa#.', '#aw#wa#', '.#awa#.', '..#a#..', '...#...'],
    list: [
      ['.#####.', '#bbbbb#', '#b#a#b#', '#######'], // a bunker
      ['...#...', '..#a#..', '...#...', '..###..', '...#...', '.#####.'], // a mast
      ['.###.', '#bbb#', '#aaa#', '#bbb#', '#bbb#', '#####'], // a tank
      ['..#..', '.###.', '..#..', '.#a#.', '#bbb#', '#####'], // a pylon
    ],
    bit: ['#.#', '.c.', '#.#'], // wreckage
  },
];

/**
 * @param {{ cx: CanvasRenderingContext2D, land: Uint8Array, N: number, R: number, S: any, P: any, ti: number, seed: number, centre: number[] | null, avoid: number[][] }} o
 */
export function planGlyphs(o) {
  const { cx, land, N, R, S, P, ti, seed, centre } = o, G = SIGNS[ti ? 1 : 0], D = S.districts || [];
  const css = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
  const at = (x, z) => [Math.round((x / R + 1) / 2 * N), Math.round((z / R + 1) / 2 * N)];
  const used = (o.avoid || []).map((p) => at(p[0], p[1]));
  const free = (px, py, gap) => px > 6 && py > 6 && px < N - 6 && py < N - 12 && land[py * N + px] === 1 && land[(py + 3) * N + px] === 1 && land[(py - 3) * N + px] === 1 && !used.some((u) => Math.abs(u[0] - px) < gap && Math.abs(u[1] - py) < gap);
  /** @type {Record<string, string>} */
  const cols = { '#': css(P.ink), w: css(P.paper), a: css(ti ? P.you : P.you), b: css(ti ? P.rail : P.goal), c: ti ? 'rgb(86,104,112)' : 'rgb(104,158,92)' };
  const stamp = (px, py, rows) => { const h = rows.length, w = rows[0].length, x0 = px - (w >> 1), y0 = py - (h >> 1); for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) { const col = cols[rows[r][c]]; if (col) { cx.fillStyle = col; cx.fillRect(x0 + c, y0 + r, 1, 1); } } used.push([px, py]); };
  // lanes between the parts of the level: a dotted line down the middle of each
  cx.fillStyle = css(P.ink); cx.globalAlpha = ti ? 0.55 : 0.32;
  for (const p of S.prims || []) {
    if (p[0] !== 1) continue;
    const [ax, ay] = at(p[1], p[2]), [bx, by] = at(p[3], p[4]), len = Math.max(1, Math.hypot(bx - ax, by - ay));
    for (let k = 0; k <= len; k++) { if (k % 4 > 1) continue; const x = Math.round(ax + (bx - ax) * k / len), y = Math.round(ay + (by - ay) * k / len); if (x > 0 && y > 0 && x < N && y < N && land[y * N + x]) cx.fillRect(x, y, 1, 1); }
  }
  cx.globalAlpha = 1;
  // quarter labels sit eight pixels above each quarter's middle (orders.js): keep signs off them
  for (const q of D) { const [px, py] = at(q.x, q.z); used.push([px, py - 8]); }
  if (centre) { const [px, py] = at(centre[0], centre[1]); if (free(px, py, 7)) stamp(px, py, G.centre); }
  D.forEach((q, n) => { // one sign per quarter, pushed out from the middle of the level so the centre stays readable
    const d0 = Math.hypot(q.x, q.z), ux = d0 > 1 ? q.x / d0 : 0, uz = d0 > 1 ? q.z / d0 : 1, sign = G.list[(n + seed) % G.list.length];
    for (const k of [0.3, 0.5, 0.12, -0.3]) { const [px, py] = at(q.x + ux * q.r * k, q.z + uz * q.r * k + (d0 > 1 ? 0 : q.r * 0.2)); if (free(px, py + 3, 9)) { stamp(px, py + 3, sign); break; } }
  });
  for (const g of S.gates || []) { // the narrow places: two posts
    const [px, py] = at(g.x, g.z); if (!free(px, py, 6)) continue;
    const sx = Math.round(Math.cos(g.yaw) * 3), sy = Math.round(-Math.sin(g.yaw) * 3);
    cx.fillStyle = cols['#']; cx.fillRect(px + sx - 1, py + sy - 1, 2, 2); cx.fillRect(px - sx - 1, py - sy - 1, 2, 2); used.push([px, py]);
  }
  for (let k = 0, put = 0; k < 90 && put < 16; k++) { // a scatter over the open ground
    const px = 8 + Math.floor(hash(k, 3, seed) * (N - 16)), py = 8 + Math.floor(hash(k, 7, seed) * (N - 22));
    if (free(px, py, 8)) { stamp(px, py, G.bit); put++; }
  }
}
