// @ts-check
// Zero-allocation 8m spatial hash for combat target queries (Projectiles, AOE blasts, beam sweeps).
// Uses an active-cell reset list and monotonically increasing query stamps so rebuilding & querying
// 85+ targets across 80+ active projectiles allocates zero arrays or Sets on the GC heap.

const CELL = 8;
const INV_CELL = 1 / CELL;
const SIDE = 64;
const HALF_WORLD = (SIDE * CELL) / 2;

const clampCell = (v) => (v < 0 ? 0 : v >= SIDE ? SIDE - 1 : v);
let _nextStamp = 1;
const nextStamp = () => ((_nextStamp = (_nextStamp + 1) | 0) || (_nextStamp = 1));

export class TargetGrid {
  constructor() {
    /** @type {any[][]} */
    this.cells = Array.from({ length: SIDE * SIDE }, () => []);
    /** @type {any[][]} */
    this.active = [];
    /** @type {any[]} */
    this.hits = [];
    /** @type {any[][]} */
    this._stack = [];
    this._depth = 0;
  }

  clear() {
    const act = this.active;
    for (let i = 0; i < act.length; i++) act[i].length = 0;
    act.length = 0;
  }

  /** @param {any[]} targets */
  build(targets) {
    this.clear();
    const cells = this.cells, act = this.active;
    for (let i = 0; i < targets.length; i++) {
      const t = targets[i];
      if (!t || !t.alive) continue;
      const r = (t.radius || 1) + 0.05;
      const x0 = clampCell(Math.floor((t.x - r + HALF_WORLD) * INV_CELL));
      const x1 = clampCell(Math.floor((t.x + r + HALF_WORLD) * INV_CELL));
      const z0 = clampCell(Math.floor((t.z - r + HALF_WORLD) * INV_CELL));
      const z1 = clampCell(Math.floor((t.z + r + HALF_WORLD) * INV_CELL));
      for (let gz = z0; gz <= z1; gz++) {
        const row = gz * SIDE;
        for (let gx = x0; gx <= x1; gx++) {
          const c = cells[row + gx];
          if (c.length === 0) act.push(c);
          c.push(t);
        }
      }
    }
  }

  /** @param {any[]} shots @param {number} team */
  buildShots(shots, team) {
    this.clear();
    const cells = this.cells, act = this.active;
    for (let i = 0; i < shots.length; i++) {
      const p = shots[i];
      if (!p || p.dead || p.team !== team) continue;
      const r = (p.r || 0.2) + 0.05;
      const x0 = clampCell(Math.floor((p.x - r + HALF_WORLD) * INV_CELL));
      const x1 = clampCell(Math.floor((p.x + r + HALF_WORLD) * INV_CELL));
      const z0 = clampCell(Math.floor((p.z - r + HALF_WORLD) * INV_CELL));
      const z1 = clampCell(Math.floor((p.z + r + HALF_WORLD) * INV_CELL));
      for (let gz = z0; gz <= z1; gz++) {
        const row = gz * SIDE;
        for (let gx = x0; gx <= x1; gx++) {
          const c = cells[row + gx];
          if (c.length === 0) act.push(c);
          c.push(p);
        }
      }
    }
  }

  /**
   * Collect unique targets overlapping `[bx0, bx1] x [bz0, bz1]` into `this.hits` (reused buffer).
   * @param {number} bx0
   * @param {number} bz0
   * @param {number} bx1
   * @param {number} bz1
   * @returns {any[]}
   */
  queryBox(bx0, bz0, bx1, bz1) {
    const out = this.hits;
    out.length = 0;
    const st = nextStamp();
    const x0 = clampCell(Math.floor((Math.min(bx0, bx1) + HALF_WORLD) * INV_CELL));
    const x1 = clampCell(Math.floor((Math.max(bx0, bx1) + HALF_WORLD) * INV_CELL));
    const z0 = clampCell(Math.floor((Math.min(bz0, bz1) + HALF_WORLD) * INV_CELL));
    const z1 = clampCell(Math.floor((Math.max(bz0, bz1) + HALF_WORLD) * INV_CELL));
    const cells = this.cells;
    for (let gz = z0; gz <= z1; gz++) {
      const row = gz * SIDE;
      for (let gx = x0; gx <= x1; gx++) {
        const c = cells[row + gx];
        for (let k = 0; k < c.length; k++) {
          const t = c[k];
          if (t._tgSt === st) continue;
          t._tgSt = st;
          out.push(t);
        }
      }
    }
    return out;
  }

  /**
   * Re-entrant iteration over unique targets overlapping `[bx0, bx1] x [bz0, bz1]`.
   * @param {number} bx0
   * @param {number} bz0
   * @param {number} bx1
   * @param {number} bz1
   * @param {(t: any) => void} fn
   */
  forEachInBox(bx0, bz0, bx1, bz1, fn) {
    const d = this._depth++;
    let buf = this._stack[d];
    if (!buf) this._stack[d] = buf = [];
    buf.length = 0;
    const st = nextStamp();
    const x0 = clampCell(Math.floor((Math.min(bx0, bx1) + HALF_WORLD) * INV_CELL));
    const x1 = clampCell(Math.floor((Math.max(bx0, bx1) + HALF_WORLD) * INV_CELL));
    const z0 = clampCell(Math.floor((Math.min(bz0, bz1) + HALF_WORLD) * INV_CELL));
    const z1 = clampCell(Math.floor((Math.max(bz0, bz1) + HALF_WORLD) * INV_CELL));
    const cells = this.cells;
    for (let gz = z0; gz <= z1; gz++) {
      const row = gz * SIDE;
      for (let gx = x0; gx <= x1; gx++) {
        const c = cells[row + gx];
        for (let k = 0; k < c.length; k++) {
          const t = c[k];
          if (t._tgSt === st) continue;
          t._tgSt = st;
          buf.push(t);
        }
      }
    }
    try {
      for (let i = 0; i < buf.length; i++) fn(buf[i]);
    } finally {
      buf.length = 0;
      this._depth--;
    }
  }

  /**
   * @param {number} x
   * @param {number} z
   * @param {number} r
   * @param {(t: any) => void} fn
   */
  forEachNear(x, z, r, fn) {
    this.forEachInBox(x - r, z - r, x + r, z + r, fn);
  }

  /**
   * Find nearest alive, targetable entity within `maxR` of `(x, z)`.
   * @param {number} x
   * @param {number} z
   * @param {number} maxR
   * @param {any[]} [fallback]
   */
  nearest(x, z, maxR, fallback) {
    let best = null, bd = maxR * maxR;
    /* a short list is cheaper to scan than the cells, and it also sees entities made since the grid was last built this frame */
    if (fallback && (maxR > 56 || fallback.length <= 16)) {
      for (let i = 0; i < fallback.length; i++) {
        const t = fallback[i];
        if (!t.alive || t.untargetable) continue;
        const dx = t.x - x, dz = t.z - z, d = dx * dx + dz * dz;
        if (d < bd) { bd = d; best = t; }
      }
      return best;
    }
    const pad = maxR + 2;
    const st = nextStamp();
    const x0 = clampCell(Math.floor((x - pad + HALF_WORLD) * INV_CELL));
    const x1 = clampCell(Math.floor((x + pad + HALF_WORLD) * INV_CELL));
    const z0 = clampCell(Math.floor((z - pad + HALF_WORLD) * INV_CELL));
    const z1 = clampCell(Math.floor((z + pad + HALF_WORLD) * INV_CELL));
    const cells = this.cells;
    for (let gz = z0; gz <= z1; gz++) {
      const row = gz * SIDE;
      for (let gx = x0; gx <= x1; gx++) {
        const c = cells[row + gx];
        for (let k = 0; k < c.length; k++) {
          const t = c[k];
          if (t._tgSt === st) continue;
          t._tgSt = st;
          if (!t.alive || t.untargetable) continue;
          const dx = t.x - x, dz = t.z - z, d = dx * dx + dz * dz;
          if (d < bd) { bd = d; best = t; }
        }
      }
    }
    return best;
  }
}
