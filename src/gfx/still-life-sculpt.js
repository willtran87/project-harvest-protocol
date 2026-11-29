// @ts-check
// High-detail organic spline/lathe sculpting toolkit + 72-seg artisanal Porcelain Ramen Bowl (with lotus/wave cobalt
// cartouches & 28 relief Greek-key spirals), 4-layer zero-clipping wavy alkaline ramen skeins, spiral-seared Chashu,
// curved embossed Nori, Menma bamboo shoots, 28-tooth Narutomaki, jammy soy-marinated Tamago, sesame, and scallions.
import * as THREE from 'three';
import { setMatClass, setDetail } from './build.js';
import { clamp, lerp, smooth } from '../core/util.js';

const TAU = Math.PI * 2;
const _cA = new THREE.Color();
const _cB = new THREE.Color();
const _up = new THREE.Vector3();
const _nrm = new THREE.Vector3();
const _bin = new THREE.Vector3();
const _pt = new THREE.Vector3();
const _v = new THREE.Vector3();

/**
 * Quintic C2 smootherstep (zero 1st and 2nd derivative at 0 and 1 for velvet-smooth motion).
 * @param {number} x
 */
export function smoother(x) {
  const t = clamp(x, 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/**
 * @param {number} h1
 * @param {number} h2
 * @param {number} t
 */
export function lerpHex(h1, h2, t) {
  _cA.setHex(h1);
  _cB.setHex(h2);
  _cA.lerp(_cB, clamp(t, 0, 1));
  return _cA.getHex();
}

/**
 * Sweep a seamless, C2-continuous variable-radius tube (open with rounded endcaps, OR closed seamless loop)
 * along 3D control points and push directly into a Builder (`b.solid` or `b.glow`) with zero internal seams.
 *
 * @param {import('./build.js').Builder} b
 * @param {Array<[number, number, number]>} pts
 * @param {(u: number) => number} radiusFn
 * @param {{
 *   closed?: boolean,
 *   tubularSegs?: number,
 *   radialSegs?: number,
 *   sx?: number,
 *   sy?: number,
 *   groove?: number,
 *   squareness?: number,
 *   color: number | ((u: number, ang: number) => number),
 *   glow?: number,
 *   flex?: number | ((u: number) => number),
 *   matClass?: number,
 *   detail?: number,
 *   upHint?: [number, number, number],
 * }} opts
 */
export function pushSweptTube(b, pts, radiusFn, opts) {
  const closed = !!opts.closed;
  const curve = new THREE.CatmullRomCurve3(
    pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
    closed,
    'centripetal',
    0.5
  );
  const tSeg = opts.tubularSegs ?? 32;
  const rSeg = opts.radialSegs ?? 12;
  const sx = opts.sx ?? 1;
  const sy = opts.sy ?? 1;
  const groove = opts.groove ?? 0;
  const sq = opts.squareness ?? 0;
  const glow = opts.glow ?? 0;
  const cls = opts.matClass ?? 5;
  const det = opts.detail ?? 0;
  const tid = glow ? 0 : det + 32 * cls;

  /** @type {number[]} */
  const us = [];
  if (closed) {
    for (let i = 0; i <= tSeg; i++) us.push(i / tSeg);
  } else {
    us.push(0, 0.015);
    for (let i = 0; i <= tSeg; i++) us.push(0.04 + (i / tSeg) * 0.92);
    us.push(0.985, 1.0);
  }
  const rings = us.length;

  /** @type {THREE.Vector3[]} */ const centers = [];
  /** @type {THREE.Vector3[]} */ const normals = [];
  /** @type {THREE.Vector3[]} */ const binormals = [];
  /** @type {THREE.Vector3[]} */ const tangents = [];

  if (closed) {
    const frames = curve.computeFrenetFrames(tSeg, true);
    for (let i = 0; i <= tSeg; i++) {
      centers.push(curve.getPointAt(i / tSeg));
      tangents.push(frames.tangents[i]);
      normals.push(frames.normals[i]);
      binormals.push(frames.binormals[i]);
    }
  } else {
    _up.set(...(opts.upHint || [0, 1, 0])).normalize();
    for (let i = 0; i < rings; i++) {
      const u = clamp(us[i], 0, 1);
      const c = curve.getPointAt(u);
      const t = curve.getTangentAt(u).normalize();
      centers.push(c);
      tangents.push(t);
      if (i === 0) {
        if (Math.abs(t.dot(_up)) > 0.92) _up.set(1, 0, 0);
        _nrm.crossVectors(_up, t).normalize();
        _bin.crossVectors(t, _nrm).normalize();
      } else {
        const prevT = tangents[i - 1];
        _nrm.copy(normals[i - 1]);
        const axis = _v.crossVectors(prevT, t);
        const s = axis.length();
        if (s > 1e-5) {
          axis.multiplyScalar(1 / s);
          const ang = Math.asin(clamp(s, -1, 1));
          _nrm.applyAxisAngle(axis, ang).normalize();
        }
        _bin.crossVectors(t, _nrm).normalize();
      }
      normals.push(_nrm.clone());
      binormals.push(_bin.clone());
    }
  }

  const cols = rSeg + 1;
  const vCount = rings * cols;
  const posArr = new Float32Array(vCount * 3);
  const colArr = new Float32Array(vCount * 3);
  const fxArr = new Float32Array(vCount * 4);
  const indices = [];

  for (let i = 0; i < rings; i++) {
    const uRaw = us[i];
    let capScale = 1;
    let u = closed ? uRaw : clamp((uRaw - 0.04) / 0.92, 0, 1);
    let capPush = 0;
    if (!closed) {
      if (i === 0) { capScale = 0.002; u = 0; capPush = -radiusFn(0) * 0.45; }
      else if (i === 1) { capScale = 0.68; u = 0; }
      else if (i === rings - 2) { capScale = 0.68; u = 1; }
      else if (i === rings - 1) { capScale = 0.002; u = 1; capPush = radiusFn(1) * 0.45; }
    }

    const rBase = Math.max(0.0005, radiusFn(u) * capScale);
    const c = centers[i], N = normals[i], B = binormals[i], T = tangents[i];
    const flexW = typeof opts.flex === 'function' ? opts.flex(u) : (opts.flex ?? 0);

    for (let j = 0; j < cols; j++) {
      const ang = (j / rSeg) * TAU;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const gMod = groove ? 1 - groove * Math.max(0, sa) * Math.sin(u * Math.PI) : 1;
      const sqMod = sq ? 1 + sq * Math.cos(ang * 4) : 1;
      const lx = ca * rBase * sx * sqMod;
      const ly = sa * rBase * sy * gMod * sqMod;

      const idx = i * cols + j;
      posArr[idx * 3] = c.x + N.x * lx + B.x * ly + T.x * capPush;
      posArr[idx * 3 + 1] = c.y + N.y * lx + B.y * ly + T.y * capPush;
      posArr[idx * 3 + 2] = c.z + N.z * lx + B.z * ly + T.z * capPush;

      const hex = typeof opts.color === 'function' ? opts.color(u, ang) : opts.color;
      _cA.setHex(hex);
      const shadeK = glow ? glow : (0.91 + 0.09 * sa);
      colArr[idx * 3] = _cA.r * shadeK;
      colArr[idx * 3 + 1] = _cA.g * shadeK;
      colArr[idx * 3 + 2] = _cA.b * shadeK;

      fxArr[idx * 4] = u * 1.5;
      fxArr[idx * 4 + 1] = (j / rSeg) * 0.5;
      fxArr[idx * 4 + 2] = tid;
      fxArr[idx * 4 + 3] = flexW;
    }
  }

  for (let i = 0; i < rings - 1; i++) {
    for (let j = 0; j < rSeg; j++) {
      const a = i * cols + j, bIdx = a + 1, c = (i + 1) * cols + j, d = c + 1;
      indices.push(a, bIdx, c, bIdx, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  geo.computeVertexNormals();
  const nonIdx = geo.toNonIndexed();
  geo.dispose();

  const nVerts = nonIdx.attributes.position.count;
  const cOut = new Float32Array(nVerts * 3);
  const fOut = new Float32Array(nVerts * 4);
  for (let k = 0; k < indices.length; k++) {
    const src = indices[k];
    cOut[k * 3] = colArr[src * 3];
    cOut[k * 3 + 1] = colArr[src * 3 + 1];
    cOut[k * 3 + 2] = colArr[src * 3 + 2];
    fOut[k * 4] = fxArr[src * 4];
    fOut[k * 4 + 1] = fxArr[src * 4 + 1];
    fOut[k * 4 + 2] = fxArr[src * 4 + 2];
    fOut[k * 4 + 3] = fxArr[src * 4 + 3];
  }
  nonIdx.setAttribute('color', new THREE.BufferAttribute(cOut, 3));
  nonIdx.setAttribute('aFx', new THREE.BufferAttribute(fOut, 4));
  (glow ? b.glow : b.solid).push(nonIdx);
}

/**
 * Push a custom BufferGeometry with smooth Gouraud vertex normals and a per-vertex color callback into Builder.
 * @param {import('./build.js').Builder} b
 * @param {THREE.BufferGeometry} srcGeo
 * @param {(x: number, y: number, z: number, nx: number, ny: number, nz: number) => number} colorFn
 * @param {{ matClass?: number, detail?: number, glow?: number, flex?: number }} [opts]
 */
export function pushPaintedGeo(b, srcGeo, colorFn, opts = {}) {
  srcGeo.deleteAttribute('uv');
  srcGeo.computeVertexNormals();
  const geo = srcGeo.index ? srcGeo.toNonIndexed() : srcGeo.clone();
  srcGeo.dispose();
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const n = pos.count;
  const glow = opts.glow ?? 0;
  const tid = glow ? 0 : (opts.detail ?? 0) + 32 * (opts.matClass ?? 5);
  const flex = opts.flex ?? 0;
  const col = new Float32Array(n * 3);
  const fx = new Float32Array(n * 4);

  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const nx = nor.getX(i), ny = nor.getY(i), nz = nor.getZ(i);
    _cA.setHex(colorFn(x, y, z, nx, ny, nz));
    const k = glow ? glow : 1;
    col[i * 3] = _cA.r * k;
    col[i * 3 + 1] = _cA.g * k;
    col[i * 3 + 2] = _cA.b * k;
    fx[i * 4] = x * 0.5;
    fx[i * 4 + 1] = z * 0.5;
    fx[i * 4 + 2] = tid;
    fx[i * 4 + 3] = flex;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aFx', new THREE.BufferAttribute(fx, 4));
  (glow ? b.glow : b.solid).push(geo);
}

/**
 * Ultra-Detailed 72-Segment Wheel-Thrown Porcelain Ramen Vessel:
 * Carved foot-ring, potter's throwing ribs, hand-painted cobalt wave/lotus belly motifs, 28 three-dimensional cobalt
 * Greek-key (`raimon`) spirals, double interior/exterior cobalt hairline rims, and gilded lip highlight.
 * @param {import('./build.js').Builder} b
 * @param {boolean} war
 * @param {boolean} [includeStaticBroth=true]
 */
export function addGourmetRamenBowl(b, war, includeStaticBroth = true) {
  const profile = [
    [0.01, -0.38], [0.46, -0.38], [0.49, -0.34], [0.52, -0.29], [0.70, -0.22],
    [0.86, -0.11], [0.96, 0.02], [1.03, 0.16], [1.075, 0.30], [1.102, 0.425],
    [1.082, 0.458], [1.045, 0.456], [1.016, 0.425], [0.965, 0.28], [0.83, 0.09], [0.01, 0.05],
  ].map(([r, y]) => new THREE.Vector2(r, y));

  if (!war) {
    setMatClass(2); setDetail(0);
    b.cyl(0xdcd2c0, 0.47, 0.515, 0.115, 56, 0, -0.415, 0);
    b.torus(0x2244a4, 0.508, 0.013, 0, -0.358, 0, Math.PI / 2, 0, 0, 56);
    b.torus(0xe6b85c, 0.492, 0.008, 0, -0.465, 0, Math.PI / 2, 0, 0, 56);

    const lathe = new THREE.LatheGeometry(profile, 72);
    pushPaintedGeo(b, lathe, (x, y, z, nx, _ny, nz) => {
      const r = Math.hypot(x, z);
      const a = Math.atan2(z, x);
      const outer = (nx * x + nz * z) > 0 && r > 0.62;
      // Double interior cobalt hairline bands + scalloped wave pattern inside the lip
      if (!outer && r > 0.92) {
        if ((y > 0.382 && y < 0.402) || (y > 0.342 && y < 0.356)) return 0x2a4eb2;
        if (y > 0.356 && y < 0.382 && Math.sin(a * 28) > 0.25) return 0x466cc8;
      }
      if (outer && ((y > 0.388 && y < 0.412) || (y > 0.202 && y < 0.224))) return 0x2042a0;
      // Hand-painted cobalt blue seigaiha waves & 6 floral peony medallions on the lower porcelain curve!
      if (outer && y < 0.18 && y > -0.26) {
        const medAng = ((a % (TAU / 6)) + TAU / 6) % (TAU / 6) - TAU / 12;
        const medDist = Math.hypot(medAng * 0.92, y - 0.01);
        if (medDist < 0.105) {
          const petal = 0.068 + 0.024 * Math.cos(Math.atan2(y - 0.01, medAng * 0.92) * 6);
          if (medDist < 0.024) return 0xfefaf0;
          if (medDist < petal) return 0x2448ab;
          if (medDist < petal + 0.016) return 0x6286dc;
        }
        const lotus = Math.sin(a * 12) * 0.052;
        const arch = Math.abs(y - (-0.06 + lotus));
        if (arch < 0.020) return 0x2c52b8;
        if (arch < 0.042 && Math.cos(a * 24) > 0.3) return 0x5c80d6;
        const rib = Math.sin(y * 72) * 0.5 + 0.5;
        return lerpHex(0xede5d5, 0xfcfaf4, rib);
      }
      if (y > 0.442) return 0xf6dca0;
      return r < 0.96 && y < 0.36 ? 0xf5efe2 : 0xfdfaf4;
    }, { matClass: 2, detail: 0 });

    setMatClass(2); setDetail(0);
    // 28 Crisp 3D Relief Cobalt Greek-Key (`Raimon`) Spirals around the upper frieze!
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * TAU;
      const ca = Math.cos(a), sa = Math.sin(a);
      const tx = -sa, tz = ca;
      const ry = -a + Math.PI / 2;
      b.box(0x2042a0, 0.132, 0.020, 0.024, ca * 1.072 - tx * 0.010, 0.352, sa * 1.072 - tz * 0.010, -0.28, ry, 0);
      b.box(0x2042a0, 0.020, 0.082, 0.024, ca * 1.056 + tx * 0.046, 0.312, sa * 1.056 + tz * 0.046, -0.28, ry, 0);
      b.box(0x2042a0, 0.088, 0.020, 0.024, ca * 1.040 + tx * 0.012, 0.272, sa * 1.040 + tz * 0.012, -0.28, ry, 0);
      b.box(0x2042a0, 0.020, 0.046, 0.024, ca * 1.048 - tx * 0.022, 0.295, sa * 1.048 - tz * 0.022, -0.28, ry, 0);
      b.box(0x2042a0, 0.046, 0.018, 0.024, ca * 1.054 - tx * 0.004, 0.316, sa * 1.054 - tz * 0.004, -0.28, ry, 0);
    }
    b.torus(0x2042a0, 1.090, 0.014, 0, 0.400, 0, Math.PI / 2, 0, 0, 64);
    b.torus(0x2042a0, 1.012, 0.013, 0, 0.216, 0, Math.PI / 2, 0, 0, 64);
    b.torus(0xf2cf7e, 1.064, 0.009, 0, 0.456, 0, Math.PI / 2, 0, 0, 64);

    if (includeStaticBroth) {
      const brothGeo = new THREE.RingGeometry(0.002, 0.968, 64, 14);
      brothGeo.rotateX(-Math.PI / 2);
      brothGeo.translate(0, 0.215, 0);
      pushPaintedGeo(b, brothGeo, (x, _y, z) => {
        const u = clamp(Math.hypot(x, z) / 0.968, 0, 1);
        if (u > 0.94) return 0xffe6a8;
        return lerpHex(0xf5ae38, 0xc46214, Math.pow(u, 1.38));
      }, { matClass: 8, detail: 0 });

      for (let i = 0; i < 22; i++) {
        const a = i * 2.39996;
        const r = 0.22 + ((i * 37) % 13) * 0.052;
        b.gball(i % 4 === 0 ? 0xfff4c8 : 0xffd268, 1.45, 0.013 + (i % 3) * 0.005, 1, Math.cos(a) * r, 0.222, Math.sin(a) * r, 1.5, 0.3, 1.5);
      }
    }
  } else {
    setMatClass(1); setDetail(9);
    b.cyl(0x181e26, 0.47, 0.515, 0.115, 44, 0, -0.415, 0);
    b.lathe(0x2b333e, profile.map((v) => [v.x, v.y]), 48, 0, 0, 0);
    setMatClass(2); setDetail(3);
    b.torus(0xd89624, 1.084, 0.022, 0, 0.34, 0, Math.PI / 2, 0, 0, 48);
    b.torus(0xe664c4, 1.096, 0.015, 0, 0.43, 0, Math.PI / 2, 0, 0, 48);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * TAU;
      b.gbox(0xff78dc, 1.95, 0.075, 0.024, 0.030, Math.cos(a) * 1.070, 0.35, Math.sin(a) * 1.070, 0, -a + Math.PI / 2, 0);
    }
    if (includeStaticBroth) {
      setMatClass(8); setDetail(0);
      b.cyl(0x0c1118, 0.96, 0.94, 0.03, 40, 0, 0.205, 0);
      b.torus(0xff78dc, 0.68, 0.016, 0, 0.225, 0, Math.PI / 2, 0, 0, 40);
    }
  }
  setMatClass(-1); setDetail(-1);
}

/**
 * Create a high-density live vertex-undulating Tonkotsu-Shoyu Broth surface mesh (64x28 radial grid) for Scene 1
 * with slow, meditative concentric liquid wave trains, golden foam crests, and warm amber troughs.
 *
 * @param {boolean} war
 * @param {THREE.Material} mat
 */
export function createDynamicBrothMesh(war, mat) {
  const rMax = 0.968;
  const geo = new THREE.RingGeometry(0.002, rMax, 64, 28);
  geo.deleteAttribute('uv');
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0.215, 0);

  const pos = geo.attributes.position;
  const n = pos.count;
  const col = new Float32Array(n * 3);
  const fx = new Float32Array(n * 4);
  const baseCol = new Float32Array(n * 3);
  const tid = 0 + 32 * 8;

  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const u = clamp(Math.hypot(x, z) / rMax, 0, 1);
    const hex = war
      ? (u > 0.93 ? 0xff78dc : lerpHex(0x1b2636, 0x0d131c, u))
      : (u > 0.94 ? 0xffebb2 : lerpHex(0xf6b23c, 0xc86416, Math.pow(u, 1.32)));
    _cA.setHex(hex);
    baseCol[i * 3] = col[i * 3] = _cA.r;
    baseCol[i * 3 + 1] = col[i * 3 + 1] = _cA.g;
    baseCol[i * 3 + 2] = col[i * 3 + 2] = _cA.b;
    fx[i * 4] = x * 0.5;
    fx[i * 4 + 1] = z * 0.5;
    fx[i * 4 + 2] = tid;
    fx[i * 4 + 3] = 0;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aFx', new THREE.BufferAttribute(fx, 4));
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;

  /**
   * @param {number} t
   * @param {Array<{ x: number, z: number, age: number, amp: number }>} impulses
   */
  const updateWaves = (t, impulses) => {
    const pa = pos.array;
    const ca = geo.attributes.color.array;
    const life = 3.8;
    for (let i = 0; i < n; i++) {
      const i3 = i * 3;
      const x = pa[i3], z = pa[i3 + 2];
      const rCenter = Math.hypot(x, z);
      const wallDamp = Math.sin(clamp((1 - rCenter / rMax) * 3.0, 0, 1) * Math.PI * 0.5);

      let dy = (Math.sin(rCenter * 8.5 - t * 1.85) * 0.008 + Math.cos(x * 5.5 + z * 4.5 + t * 1.25) * 0.004) * wallDamp;
      let crest = 0;
      let trough = 0;
      for (let k = 0; k < impulses.length; k++) {
        const imp = impulses[k];
        if (imp.age <= 0 || imp.age > life) continue;
        const d = Math.hypot(x - imp.x, z - imp.z);
        // Stately, viscous golden broth wave speed (`0.44` world units/s)
        const front = imp.age * 0.44;
        const env = Math.exp(-((d - front) ** 2) / 0.042) * Math.pow(1 - imp.age / life, 1.3);
        const wv = Math.cos((d - front) * 23.0) * env * imp.amp * wallDamp;
        dy += wv;
        if (wv > 0) crest += wv * 14.0;
        else trough += (-wv) * 11.0;
      }
      pa[i3 + 1] = 0.215 + dy;
      const lift = clamp(crest, 0, 0.70);
      const dip = clamp(trough, 0, 0.44);
      const r0 = baseCol[i3] * (1 - dip * 0.38);
      const g0 = baseCol[i3 + 1] * (1 - dip * 0.45);
      const b0 = baseCol[i3 + 2] * (1 - dip * 0.50);
      ca[i3] = lerp(r0, 1.0, lift);
      ca[i3 + 1] = lerp(g0, war ? 0.56 : 0.96, lift);
      ca[i3 + 2] = lerp(b0, war ? 0.92 : 0.78, lift);
    }
    pos.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
    geo.computeVertexNormals();
  };

  return { mesh, geo, updateWaves };
}

/**
 * Analytic spatial clearance envelope: depresses any noodle point underneath the Egg (-0.42, 0.16),
 * Narutomaki (0.08, 0.28), and Chashu (0.45, -0.18) so toppings NEVER clip or intersect a single strand!
 * @param {number} x
 * @param {number} y
 * @param {number} z
 */
function clearToppingsY(x, y, z) {
  const dEgg = Math.hypot((x + 0.42) / 0.36, (z - 0.16) / 0.32);
  if (dEgg < 1.15) {
    const k = clamp((1.15 - dEgg) / 0.45, 0, 1);
    y = Math.min(y, lerp(y, 0.252, k));
  }
  const dNaru = Math.hypot((x - 0.08) / 0.34, (z - 0.28) / 0.30);
  if (dNaru < 1.14) {
    const k = clamp((1.14 - dNaru) / 0.45, 0, 1);
    y = Math.min(y, lerp(y, 0.272, k));
  }
  const dCha = Math.hypot((x - 0.45) / 0.33, (z + 0.18) / 0.31);
  if (dCha < 1.12) {
    const k = clamp((1.12 - dCha) / 0.45, 0, 1);
    y = Math.min(y, lerp(y, 0.265, k));
  }
  const dShii = Math.hypot((x + 0.52) / 0.26, (z + 0.20) / 0.26);
  if (dShii < 1.12) {
    const k = clamp((1.12 - dShii) / 0.45, 0, 1);
    y = Math.min(y, lerp(y, 0.275, k));
  }
  return y;
}

/**
 * High-density hand-cut wavy alkaline ramen skein (`chijiremen`, 240 tubular segments, subtle square-cut bevel)
 * with rear-mounded folding and analytic topping clearance so zero strands ever clip toppings!
 *
 * @param {import('./build.js').Builder} b
 * @param {boolean} war
 * @param {number} variant 0 | 1 | 2 | 3
 */
export function addContinuousWavyRamenSkein(b, war, variant = 0) {
  /** @type {Array<[number, number, number]>} */
  const pts = [];
  const N = 112;
  const phase = variant * 1.5708;
  const rxBase = [0.60, 0.52, 0.45, 0.38][variant % 4];
  const rzBase = [0.56, 0.59, 0.47, 0.41][variant % 4];
  const yBase = [0.23, 0.27, 0.31, 0.34][variant % 4];

  for (let i = 0; i < N; i++) {
    const t = (i / N) * TAU;
    const lobe = 0.70 + 0.30 * Math.cos(3 * t + phase);
    const crinkleR = 0.026 * Math.sin(28 * t + variant * 1.7);
    const crinkleY = 0.018 * Math.cos(28 * t + variant * 0.9);
    const x = Math.cos(2 * t + phase) * rxBase * lobe + Math.cos(5 * t + variant) * 0.055 + crinkleR;
    const z = Math.sin(2 * t + phase) * rzBase * lobe + Math.sin(5 * t + variant) * 0.055 - crinkleR - 0.06;
    const rearPillow = clamp((-z + 0.12) / 0.66, 0, 1) * (0.17 + variant * 0.042);
    const archY = Math.pow(0.5 + 0.5 * Math.sin(3 * t + phase * 0.5), 1.4) * 0.125 + rearPillow;
    const y = clearToppingsY(x, yBase + archY + crinkleY, z);
    pts.push([x, y, z]);
  }

  const cLight = war
    ? (variant % 2 === 1 ? 0x9e3e84 : 0x3a4658)
    : [0xf9dc72, 0xf6cf5e, 0xfee78a, 0xfbe07c][variant % 4];
  const cWarm = war ? 0x1e2630 : 0xe09426;

  pushSweptTube(b, pts, () => 0.032, {
    closed: true,
    tubularSegs: 240,
    radialSegs: 12,
    squareness: 0.065,
    color: (u) => lerpHex(cWarm, cLight, 0.5 + 0.5 * Math.sin(u * TAU * 4 + phase)),
    flex: 0.24,
    matClass: war ? 1 : 6,
    detail: war ? 15 : 0,
  });
}

/**
 * Signature playful S-curling golden ramen noodle arching out over the rear-right rim + companion curl & scallion ring!
 * @param {import('./build.js').Builder} b
 * @param {boolean} war
 */
export function addHeroCurlingNoodle(b, war) {
  /** @type {Array<[number, number, number]>} */
  const base = [
    [-0.08, 0.30, -0.24],
    [0.14, 0.44, -0.36],
    [0.38, 0.62, -0.52],
    [0.68, 0.86, -0.74],
    [1.00, 0.83, -0.92],
    [1.16, 0.58, -1.00],
    [1.10, 0.36, -0.96],
    [0.95, 0.34, -0.88],
    [0.91, 0.46, -0.86],
  ];
  const baseCurve = new THREE.CatmullRomCurve3(base.map((p) => new THREE.Vector3(...p)));
  /** @type {Array<[number, number, number]>} */
  const wavyPts = [];
  for (let i = 0; i <= 46; i++) {
    const u = i / 46;
    const p = baseCurve.getPointAt(u);
    const wave = Math.sin(u * Math.PI * 14) * 0.016 * Math.sin(u * Math.PI);
    wavyPts.push([p.x + wave, p.y + wave * 0.6, p.z - wave]);
  }
  pushSweptTube(b, wavyPts, (u) => lerp(0.039, 0.032, u), {
    tubularSegs: 72,
    radialSegs: 12,
    squareness: 0.065,
    color: (u) => (war ? (u > 0.74 ? 0xff78dc : 0x384454) : lerpHex(0xe8a232, 0xffe684, Math.sin(u * Math.PI * 0.85))),
    flex: (u) => smooth(u) * 0.32,
    matClass: war ? 1 : 6,
    detail: 0,
  });

  // Companion high-arching noodle loop crowning the rear noodle mound (like the reference middle Noodle Newt!)
  /** @type {Array<[number, number, number]>} */
  const archLoop = [
    [-0.28, 0.38, -0.32],
    [-0.18, 0.64, -0.44],
    [-0.02, 0.74, -0.48],
    [0.14, 0.60, -0.44],
    [0.20, 0.40, -0.34],
  ];
  pushSweptTube(b, archLoop, () => 0.034, {
    tubularSegs: 44,
    radialSegs: 12,
    squareness: 0.06,
    color: war ? 0x425064 : (u) => lerpHex(0xe69e2e, 0xffe684, Math.sin(u * Math.PI)),
    flex: (u) => Math.sin(u * Math.PI) * 0.26,
    matClass: war ? 1 : 6,
    detail: 0,
  });

  if (war) b.gball(0xff78dc, 2.1, 0.038, 1, 0.91, 0.46, -0.86);
}

/**
 * High-detail 28-tooth scalloped Narutomaki fishcake + tucked companion slice with continuous `@` sakura-pink spiral!
 * @param {import('./build.js').Builder} b
 * @param {boolean} war
 */
export function addNarutomakiTopping(b, war) {
  const slices = [
    { pos: new THREE.Vector3(0.08, 0.435, 0.28), rot: new THREE.Euler(-0.68, 0.22, 0.08), sc: 1.0 },
    { pos: new THREE.Vector3(0.21, 0.395, 0.16), rot: new THREE.Euler(-0.62, 0.34, -0.06), sc: 0.86 },
  ];

  for (let si = 0; si < slices.length; si++) {
    const sl = slices[si];
    const naruGroup = new THREE.Matrix4().compose(
      sl.pos,
      new THREE.Quaternion().setFromEuler(sl.rot),
      new THREE.Vector3(sl.sc, sl.sc, sl.sc)
    );

    const shape = new THREE.Shape();
    const nSteps = 196;
    for (let i = 0; i <= nSteps; i++) {
      const a = (i / nSteps) * TAU;
      const r = 0.245 + 0.022 * Math.cos(a * 28);
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    const discGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.068,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.010,
      bevelSegments: 3,
      curveSegments: 2,
    });
    discGeo.translate(0, 0, -0.034);
    discGeo.applyMatrix4(naruGroup);
    pushPaintedGeo(b, discGeo, () => (war ? (si === 0 ? 0x36404e : 0x2c3440) : 0xfffdf9), { matClass: war ? 1 : 6, detail: 0 });

    /** @type {Array<[number, number, number]>} */
    const spiralPts = [];
    for (let i = 0; i <= 48; i++) {
      const u = i / 48;
      const th = u * TAU * 1.92 + 0.4;
      const sr = 0.014 + u * 0.168;
      _pt.set(Math.cos(th) * sr, Math.sin(th) * sr, 0.052).applyMatrix4(naruGroup);
      spiralPts.push([_pt.x, _pt.y, _pt.z]);
    }
    pushSweptTube(b, spiralPts, (u) => lerp(0.016, 0.022, Math.sin(u * Math.PI)) * sl.sc, {
      tubularSegs: 56,
      radialSegs: 8,
      sx: 1.15,
      sy: 0.68,
      color: war ? 0xff78dc : 0xdc3676,
      glow: war ? 1.95 : 0,
      matClass: 7,
      detail: 0,
      upHint: [0, 0, 1],
    });
  }
}

/**
 * Jammy soy-marinated Ajitsuke Tamago egg half, 3D spiral-ridged braised Chashu pork belly medallion,
 * curved embossed toasted Nori sheets, seasoned Menma bamboo shoots, toasted sesame seeds, and multi-ring Scallions!
 * @param {import('./build.js').Builder} b
 * @param {boolean} war
 */
export function addEggAndGarnishToppings(b, war) {
  // 1. Soy-Marinated Soft-Boiled Egg Half (`40x24` smooth cup + multi-ring jammy yolk + 3 catchlights!)
  const eggM = new THREE.Matrix4().compose(
    new THREE.Vector3(-0.42, 0.415, 0.16),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0.36, 0.40, -0.16)),
    new THREE.Vector3(1.14, 0.66, 0.95)
  );
  const eggCup = new THREE.SphereGeometry(0.252, 40, 24, 0, TAU, Math.PI * 0.45, Math.PI * 0.55);
  eggCup.applyMatrix4(eggM);
  pushPaintedGeo(b, eggCup, (_x, y) => (war ? 0x2b3440 : y < 0.355 ? 0xa85e22 : y < 0.39 ? 0xd4924c : 0xfffcf4), { matClass: war ? 1 : 6, detail: 0 });

  const eggFace = new THREE.CylinderGeometry(0.250, 0.244, 0.024, 42);
  eggFace.applyMatrix4(eggM);
  pushPaintedGeo(b, eggFace, (x, _y, z) => {
    if (war) return 0x384250;
    const edge = clamp(Math.hypot(x + 0.42, z - 0.16) / 0.27, 0, 1);
    return edge > 0.88 ? 0xc27834 : edge > 0.78 ? 0xedd2a8 : 0xfffdf8;
  }, { matClass: war ? 1 : 6, detail: 0 });

  const yolkGeo = new THREE.SphereGeometry(0.148, 36, 20, 0, TAU, 0, Math.PI * 0.56);
  yolkGeo.scale(1.0, 0.46, 1.0);
  yolkGeo.translate(0.01, 0.015, 0);
  yolkGeo.applyMatrix4(eggM);
  if (!war) {
    pushPaintedGeo(b, yolkGeo, (x, _y, z) => {
      const d = Math.hypot(x + 0.41, z - 0.16) / 0.148;
      return d < 0.34 ? 0xffda54 : d < 0.68 ? 0xf8921c : 0xd4580a;
    }, { matClass: 8, detail: 0 });
    b.gball(0xfff9e2, 1.95, 0.021, 1, -0.39, 0.474, 0.20);
    b.gball(0xffe8a8, 1.55, 0.012, 1, -0.44, 0.462, 0.14);
  } else {
    pushPaintedGeo(b, yolkGeo, () => 0xff78dc, { glow: 2.0 });
  }

  // 2. 3D Spiral-Ridged Braised Chashu Pork Belly Medallion (`48x14` sculpted surface relief!)
  const chaM = new THREE.Matrix4().compose(
    new THREE.Vector3(0.45, 0.355, -0.18),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0.28, -0.35, -0.32)),
    new THREE.Vector3(1.14, 1.0, 0.98)
  );
  const chaGeo = new THREE.CylinderGeometry(0.245, 0.242, 0.062, 48, 4);
  const cp = chaGeo.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i);
    const r = Math.hypot(x, z) / 0.245;
    const a = Math.atan2(z, x);
    const edgeNotch = 1 + 0.03 * Math.sin(a * 12);
    const spiralRelief = y > 0 ? Math.sin(r * 16 + a * 1.5) * 0.008 * (1 - r * 0.3) : 0;
    cp.setXYZ(i, x * edgeNotch, y + spiralRelief, z * edgeNotch);
  }
  chaGeo.applyMatrix4(chaM);
  pushPaintedGeo(b, chaGeo, (x, _y, z) => {
    if (war) return 0x2a3340;
    const dx = x - 0.45, dz = z + 0.18;
    const r = Math.hypot(dx, dz) / 0.245;
    const a = Math.atan2(dz, dx);
    if (r > 0.87) return 0x5c2610;
    const swirl = Math.sin(r * 16 + a * 1.5);
    return swirl > 0.18 ? 0xf8e3cc : lerpHex(0xc97450, 0x98462a, clamp(r, 0, 1));
  }, { matClass: war ? 1 : 5, detail: war ? 9 : 0 });

  // 3. Star-Scored (`Hanagiri`) Braised Shiitake Mushroom Cap + Seasoned Golden Menma Bamboo Shoots!
  const shiiM = new THREE.Matrix4().compose(
    new THREE.Vector3(-0.52, 0.365, -0.20),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0.32, 0.42, 0.26)),
    new THREE.Vector3(1.06, 0.62, 1.02)
  );
  const shiiGeo = new THREE.SphereGeometry(0.195, 36, 20, 0, TAU, 0, Math.PI * 0.58);
  const spPos = shiiGeo.attributes.position;
  for (let i = 0; i < spPos.count; i++) {
    const x = spPos.getX(i), y = spPos.getY(i), z = spPos.getZ(i);
    const r = Math.hypot(x, z) / 0.195;
    const a = Math.atan2(z, x);
    // 6-ray `hanagiri` decorative star score across the mushroom crown!
    const starRay = r < 0.72 ? Math.pow(Math.max(0, Math.cos(a * 3)), 10) * (1 - r / 0.72) : 0;
    spPos.setXYZ(i, x * (1 + 0.03 * Math.sin(a * 9)), y - starRay * 0.026, z * (1 + 0.03 * Math.cos(a * 9)));
  }
  shiiGeo.applyMatrix4(shiiM);
  pushPaintedGeo(b, shiiGeo, (x, _y, z) => {
    if (war) return 0x26303c;
    const dx = x + 0.52, dz = z + 0.20;
    const r = Math.hypot(dx, dz) / 0.195;
    const a = Math.atan2(dz, dx);
    const star = r < 0.68 && Math.pow(Math.max(0, Math.cos(a * 3 - 0.42)), 10) * (1 - r / 0.72) > 0.24;
    if (star) return 0xf8e7c4;
    return lerpHex(0x6c3618, 0x48200c, clamp(r, 0, 1));
  }, { matClass: war ? 1 : 5, detail: 0 });

  setMatClass(war ? 1 : 5); setDetail(0);
  for (const [mx, my, mz, ry] of [[0.26, 0.35, -0.38, 0.45], [0.34, 0.34, -0.44, 0.68], [0.18, 0.36, -0.46, 0.28]]) {
    b.cbox(war ? 0x343e4c : 0xd69648, 0.055, 0.026, 0.21, mx, my, mz, 0.008, 0.12, ry, -0.08);
  }

  // 4. Two Gently Curved Embossed Dark-Jade Toasted Nori Sheets tucked along the rear-left rim!
  for (const [nx0, ny0, nz0, rx, ry, rz] of [
    [-0.44, 0.455, -0.52, -0.32, 0.48, 0.12],
    [-0.14, 0.435, -0.64, -0.36, 0.14, -0.06],
  ]) {
    const noriGeo = new THREE.BoxGeometry(0.38, 0.48, 0.024, 12, 12, 2);
    const np = noriGeo.attributes.position;
    for (let i = 0; i < np.count; i++) {
      const x = np.getX(i), y = np.getY(i), z = np.getZ(i);
      const bend = (x * x) * 0.28 + Math.sin((y + 0.24) * 5.0) * 0.012;
      np.setXYZ(i, x, y, z + bend);
    }
    const nm = new THREE.Matrix4().compose(
      new THREE.Vector3(nx0, ny0, nz0),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
      new THREE.Vector3(1, 1, 1)
    );
    noriGeo.applyMatrix4(nm);
    pushPaintedGeo(b, noriGeo, (x, y) => {
      if (war) return 0x1e2630;
      const grid = (Math.sin(x * 95) * Math.sin(y * 95)) > 0.3 ? 1 : 0;
      return grid ? 0x22382b : 0x15231b;
    }, { matClass: war ? 1 : 4, detail: war ? 9 : 8 });
  }
  if (war) {
    b.gbox(0xff78dc, 1.85, 0.22, 0.028, 0.032, -0.44, 0.58, -0.50, -0.32, 0.48, 0.12);
  }

  // 5. Eight Crisp Diagonal-Cut Multi-Ring Green Scallions + Toasted White Sesame Seeds!
  const scallions = [
    [0.36, 0.385, 0.22, 0.25, 0.18],
    [0.24, 0.425, 0.02, -0.22, 0.30],
    [0.48, 0.405, 0.06, 0.32, -0.15],
    [0.22, 0.365, 0.54, 0.18, 0.22],
    [-0.12, 0.465, -0.04, -0.28, -0.20],
    [-0.24, 0.445, -0.16, 0.20, 0.26],
    [-0.04, 0.485, -0.22, -0.18, 0.14],
    [0.06, 0.525, -0.36, 0.26, -0.22],
  ];
  setMatClass(war ? 2 : 7); setDetail(0);
  for (const [sx, sy, sz, rx, rz] of scallions) {
    if (!war) {
      b.torus(0x349a22, 0.056, 0.017, sx, sy, sz, Math.PI / 2 + rx, 0.2, rz, 20);
      b.torus(0xb8f880, 0.038, 0.011, sx, sy + 0.006, sz, Math.PI / 2 + rx, 0.2, rz, 18);
    } else {
      b.torus(0xff78dc, 0.056, 0.015, sx, sy, sz, Math.PI / 2 + rx, 0.2, rz, 16);
    }
  }

  if (!war) {
    setMatClass(6); setDetail(0);
    for (let i = 0; i < 14; i++) {
      const a = i * 2.15 + 0.4;
      const r = 0.16 + (i % 5) * 0.09;
      const sx = Math.cos(a) * r, sz = Math.sin(a) * r - 0.12;
      b.ball(0xfff4d4, 0.012, 1, sx, 0.43 + (i % 3) * 0.025, sz, 1.6, 0.65, 0.9);
    }
    // Delicate Crimson `Ito Togarashi` Silk Chili Threads arching lightly over the crown!
    for (const cPts of [
      [[-0.06, 0.50, 0.12], [0.02, 0.57, 0.02], [0.12, 0.51, -0.08]],
      [[0.04, 0.49, 0.18], [0.14, 0.55, 0.12], [0.22, 0.47, 0.04]],
    ]) {
      pushSweptTube(b, /** @type {Array<[number, number, number]>} */ (cPts), () => 0.0065, {
        tubularSegs: 16,
        radialSegs: 6,
        color: 0xd92b2b,
        flex: 0.22,
        matClass: 7,
        detail: 0,
      });
    }
  }
  setMatClass(-1); setDetail(-1);
}

/**
 * Convenience wrapper adding all 4 wavy ramen skeins + hero curls + full toppings (used on the Noodle Newt's carapace).
 * @param {import('./build.js').Builder} b
 * @param {boolean} war
 */
export function addGourmetRamenToppings(b, war) {
  addContinuousWavyRamenSkein(b, war, 0);
  addContinuousWavyRamenSkein(b, war, 1);
  addContinuousWavyRamenSkein(b, war, 2);
  addContinuousWavyRamenSkein(b, war, 3);
  addHeroCurlingNoodle(b, war);
  addNarutomakiTopping(b, war);
  addEggAndGarnishToppings(b, war);
}

/**
 * Ethereal double-tendril ukiyo-e ribbon steam plume!
 * @param {import('./build.js').Builder} b
 * @param {boolean} war
 * @param {number} seed
 */
export function addCloudSteamPlume(b, war, seed = 0) {
  const s = seed % 2 === 0 ? 1 : -1;
  /** @type {Array<[number, number, number]>} */
  const pts = [
    [0, 0, 0],
    [s * 0.09, 0.18, 0.04],
    [-s * 0.11, 0.38, -0.05],
    [s * 0.14, 0.58, 0.04],
    [s * 0.24, 0.70, 0.0],
    [s * 0.15, 0.79, -0.03],
    [s * 0.06, 0.73, -0.02],
  ];
  pushSweptTube(b, pts, (u) => (0.014 + Math.sin(u * Math.PI) * 0.036) * (1 - u * 0.22), {
    tubularSegs: 36,
    radialSegs: 10,
    sx: 1.80,
    sy: 0.44,
    color: war ? 0xff78dc : (u) => lerpHex(0xf2e6d0, 0xfffefa, u),
    glow: war ? 1.55 : 1.08,
    flex: (u) => u * 0.28,
    matClass: 6,
    detail: 0,
  });
  /** @type {Array<[number, number, number]>} */
  const subPts = [
    [-s * 0.03, 0.08, -0.02],
    [-s * 0.12, 0.26, 0.03],
    [s * 0.06, 0.45, -0.03],
    [-s * 0.08, 0.62, 0.02],
  ];
  pushSweptTube(b, subPts, (u) => Math.sin(u * Math.PI) * 0.022, {
    tubularSegs: 22,
    radialSegs: 8,
    sx: 1.65,
    sy: 0.42,
    color: war ? 0xc44ea4 : 0xfaf3e6,
    glow: war ? 1.35 : 1.04,
    flex: (u) => u * 0.32,
    matClass: 6,
    detail: 0,
  });
}
