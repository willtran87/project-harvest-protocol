// @ts-check
// Shared Chapter-0-grade high-resolution procedural sculpting & live vertex-physics toolkit for Chapters I-IV:
//   - createAbyssalPlane:     Seamless #050409 water/ice occlusion horizon
//   - pushCuppedPetal:        Double-curved veined botanical lotus/flower petal mesh (replaces flat tbox blocks)
//   - pushFrostCrystal:       3D 6-pointed dendritic frost star / faceted sugar crystal
//   - pushDandelionSeed:      3D botanical achene + rostrum + 18-ray pappus seed umbrella
//   - createLiveLiquidSurface: Live vertex-rippling tea / braise broth surface with meniscus & wave crests
//   - createDeformableTube:   Real-time parallel-transport Catmull-Rom spline mesh for live flexing necks, tails & silk
import * as THREE from 'three';
import { toonMat } from './build.js';
import { clamp, lerp } from '../core/util.js';
import { lerpHex, pushSweptTube, pushPaintedGeo } from './still-life-sculpt.js';

const TAU = Math.PI * 2;
const _c = new THREE.Color();
const _cCrest = new THREE.Color();
const _up = new THREE.Vector3();
const _nrm = new THREE.Vector3();
const _bin = new THREE.Vector3();
const _ax = new THREE.Vector3();

/**
 * Clean chiaroscuro toon material for Chapters I-IV with `uWar = 0` so procedural 2D planar battle-camo/slit blotches
 * never project onto sculpted 3D curves (all War armor seams, rivets, louvers & optics are sculpted in real 3D geometry!).
 * @param {boolean} war
 * @param {{ rim?: number, rimColor?: number }} [opts]
 */
export function studioCleanMat(war, opts = {}) {
  const m = toonMat();
  m.userData.char.value = 0.5;
  m.userData.rim.value = opts.rim ?? (war ? 0.27 : 0.23);
  m.userData.rimColor.value.set(opts.rimColor ?? (war ? 0xa4deff : 0xffebd0));
  m.userData.war.value.set(0, 0, 0, -99);
  return m;
}

/**
 * Push a closed, double-walled thick-shell dish / goblet / dome (`outerFn(v)` + `innerFn(v)` joined cleanly at the lip `v=1`)
 * so `FrontSide` rendering NEVER produces backface-culled holes or jagged rims!
 *
 * @param {import('./build.js').Builder} b
 * @param {{
 *   uSegs?: number,
 *   vSegs?: number,
 *   pointFn: (u: number, v: number, isInner: boolean) => [number, number, number],
 *   colorFn: (x: number, y: number, z: number, isInner: boolean, v: number) => number,
 *   matClass?: number,
 * }} opts
 */
export function pushThickShell(b, opts) {
  const uSegs = opts.uSegs ?? 64;
  const vSegs = opts.vSegs ?? 28;
  const cols = uSegs + 1;
  const ringCount = vSegs * 2 + 1;
  const vCount = ringCount * cols;
  const pos = new Float32Array(vCount * 3);
  const isInArr = new Uint8Array(vCount);
  const vParamArr = new Float32Array(vCount);
  const indices = [];

  for (let ir = 0; ir < ringCount; ir++) {
    const isInner = ir > vSegs;
    const v = !isInner ? ir / vSegs : 1 - (ir - vSegs) / vSegs;
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const p = opts.pointFn(u, v, isInner);
      const idx = ir * cols + iu;
      pos[idx * 3] = p[0];
      pos[idx * 3 + 1] = p[1];
      pos[idx * 3 + 2] = p[2];
      isInArr[idx] = isInner ? 1 : 0;
      vParamArr[idx] = v;
    }
  }

  for (let ir = 0; ir < ringCount - 1; ir++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = ir * cols + iu;
      const bI = a + 1;
      const c = a + cols;
      const d = c + 1;
      // Outer shell grows upward (+Y) around CCW u (`cos(a), sin(a)`): `(a, c, bI)` points outward!
      indices.push(a, c, bI, bI, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.computeVertexNormals();

  // Verify outward normal on mid-outer ring (`ir = floor(vSegs * 0.5), iu = 0`); flip index winding if needed!
  const testIdx = Math.floor(vSegs * 0.5) * cols;
  const nr = geo.attributes.normal;
  const dotOut = nr.getX(testIdx) * pos[testIdx * 3] + nr.getZ(testIdx) * pos[testIdx * 3 + 2];
  if (dotOut < 0) {
    for (let k = 0; k < indices.length; k += 3) {
      const tmp = indices[k + 1];
      indices[k + 1] = indices[k + 2];
      indices[k + 2] = tmp;
    }
    geo.setIndex(indices);
    geo.computeVertexNormals();
  }

  let kTri = 0;
  pushPaintedGeo(b, geo, (x, y, z) => {
    const srcV = indices[Math.min(indices.length - 1, kTri++)];
    return opts.colorFn(x, y, z, isInArr[srcV] === 1, vParamArr[srcV]);
  }, { matClass: opts.matClass ?? 2, detail: 0 });
}

/**
 * Invisible `#050409` abyssal liquid/ice occlusion plane (`48x48` world units so `dEdge` never outlines its border).
 * @param {number} [y=-0.88]
 */
export function createAbyssalPlane(y = -0.88) {
  const geo = new THREE.PlaneGeometry(48, 48, 1, 1);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, y, 0);
  const occMat = new THREE.MeshBasicMaterial({ color: 0x050409, toneMapped: false });
  const mesh = new THREE.Mesh(geo, occMat);
  return {
    mesh,
    dispose() {
      geo.dispose();
      occMat.dispose();
    },
  };
}

/**
 * Push a sculpted, double-curved, pointed botanical petal (cupped across width, S-curved along length, subtle mid-rib
 * and translucent thickness) into a Builder with smooth vertex normals and base-to-tip color gradient.
 *
 * @param {import('./build.js').Builder} b
 * @param {{
 *   length: number,
 *   width: number,
 *   thickness?: number,
 *   cup?: number,
 *   curl?: number,
 *   baseColor: number,
 *   midColor?: number,
 *   tipColor: number,
 *   veinColor?: number,
 *   pos?: [number, number, number],
 *   rotY?: number,
 *   pitch?: number,
 *   roll?: number,
 *   uSegs?: number,
 *   vSegs?: number,
 *   matClass?: number,
 *   detail?: number,
 *   glow?: number,
 * }} opts
 */
export function pushCuppedPetal(b, opts) {
  const L = opts.length;
  const W = opts.width;
  const th = opts.thickness ?? W * 0.09;
  const cup = opts.cup ?? W * 0.24;
  const curl = opts.curl ?? L * 0.14;
  const uSegs = opts.uSegs ?? 16;
  const vSegs = opts.vSegs ?? 12;
  const glow = opts.glow ?? 0;
  const tid = glow ? 0 : (opts.detail ?? 0) + 32 * (opts.matClass ?? 6);

  const qPitch = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), opts.pitch ?? 0.55);
  const qYaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), opts.rotY ?? 0);
  const qRoll = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), opts.roll ?? 0);
  const quat = new THREE.Quaternion().multiply(qYaw).multiply(qPitch).multiply(qRoll);
  const off = opts.pos || [0, 0, 0];

  // Build closed 2-sided shell (`side = +1` inner concave face, `side = -1` outer convex face)
  const cols = vSegs + 1;
  const rows = uSegs + 1;
  const sideVerts = rows * cols;
  const totalVerts = sideVerts * 2;
  const posArr = new Float32Array(totalVerts * 3);
  const colArr = new Float32Array(totalVerts * 3);
  const fxArr = new Float32Array(totalVerts * 4);
  const indices = [];
  const pTmp = new THREE.Vector3();

  for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
    const face = sideIdx === 0 ? 1 : -1;
    const baseOffset = sideIdx * sideVerts;
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      // Classic lotus-petal silhouette: narrow base -> plump belly at u=0.45 -> pointed mucronate tip at u=1
      const widthEnv = Math.sin(Math.pow(u, 0.72) * Math.PI) * (1 - 0.18 * u * u);
      const thickEnv = Math.sin(u * Math.PI) * (1 - u * 0.55);
      const longArch = Math.sin(u * Math.PI * 0.85) * curl - u * u * u * curl * 0.55;

      const cMid = opts.midColor ?? lerpHex(opts.baseColor, opts.tipColor, 0.52);
      const uCol = u < 0.5 ? lerpHex(opts.baseColor, cMid, u * 2) : lerpHex(cMid, opts.tipColor, (u - 0.5) * 2);

      for (let iv = 0; iv <= vSegs; iv++) {
        const v = (iv / vSegs) * 2 - 1;
        const absV = Math.abs(v);
        const edgePinch = Math.sqrt(Math.max(0, 1 - v * v));
        const x = v * W * 0.5 * widthEnv;
        const cupZ = (1 - v * v) * cup * Math.sin(u * Math.PI * 0.92);
        const rib = Math.exp(-absV * 7.5) * th * 0.42 * (1 - u * 0.7);
        const zLocal = longArch - cupZ + face * (th * 0.5 * thickEnv * edgePinch + (face < 0 ? rib : -rib * 0.3));
        const yLocal = u * L;

        pTmp.set(x, yLocal, zLocal).applyQuaternion(quat);
        const idx = baseOffset + iu * cols + iv;
        posArr[idx * 3] = pTmp.x + off[0];
        posArr[idx * 3 + 1] = pTmp.y + off[1];
        posArr[idx * 3 + 2] = pTmp.z + off[2];

        const veinWave = 0.5 + 0.5 * Math.cos(v * Math.PI * 5);
        let hex = uCol;
        if (opts.veinColor !== undefined) {
          hex = lerpHex(hex, opts.veinColor, (Math.exp(-absV * 9) * 0.45 + veinWave * 0.12) * (1 - u * 0.5));
        }
        _c.setHex(hex);
        const sh = glow ? glow : (face > 0 ? 1.03 : 0.94);
        colArr[idx * 3] = _c.r * sh;
        colArr[idx * 3 + 1] = _c.g * sh;
        colArr[idx * 3 + 2] = _c.b * sh;
        fxArr[idx * 4] = u;
        fxArr[idx * 4 + 1] = v * 0.5 + 0.5;
        fxArr[idx * 4 + 2] = tid;
        fxArr[idx * 4 + 3] = u * u * 0.16;
      }
    }

    for (let iu = 0; iu < uSegs; iu++) {
      for (let iv = 0; iv < vSegs; iv++) {
        const a = baseOffset + iu * cols + iv;
        const bI = a + 1;
        const c = a + cols;
        const d = c + 1;
        if (face > 0) indices.push(a, bI, c, bI, d, c);
        else indices.push(a, c, bI, bI, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  geo.computeVertexNormals();
  const out = geo.toNonIndexed();
  geo.dispose();

  const nOut = out.attributes.position.count;
  const cFinal = new Float32Array(nOut * 3);
  const fFinal = new Float32Array(nOut * 4);
  for (let k = 0; k < indices.length; k++) {
    const s = indices[k];
    cFinal[k * 3] = colArr[s * 3];
    cFinal[k * 3 + 1] = colArr[s * 3 + 1];
    cFinal[k * 3 + 2] = colArr[s * 3 + 2];
    fFinal[k * 4] = fxArr[s * 4];
    fFinal[k * 4 + 1] = fxArr[s * 4 + 1];
    fFinal[k * 4 + 2] = fxArr[s * 4 + 2];
    fFinal[k * 4 + 3] = fxArr[s * 4 + 3];
  }
  out.setAttribute('color', new THREE.BufferAttribute(cFinal, 3));
  out.setAttribute('aFx', new THREE.BufferAttribute(fFinal, 4));
  (glow ? b.glow : b.solid).push(out);
}

/**
 * Push a 3D 6-pointed dendritic frost star / faceted spun-sugar crystal into Builder.
 * @param {import('./build.js').Builder} b
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} r
 * @param {number} col
 * @param {number} [glow=1.75]
 */
export function pushFrostCrystal(b, x, y, z, r, col, glow = 1.75) {
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI;
    const dx = Math.cos(a) * r;
    const dy = Math.sin(a) * r;
    pushSweptTube(
      b,
      [[x - dx, y - dy, z], [x, y, z], [x + dx, y + dy, z]],
      (u) => r * 0.13 * (1 - Math.abs(u - 0.5) * 1.45),
      { tubularSegs: 8, radialSegs: 5, color: col, glow }
    );
  }
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    const bx = x + Math.cos(a) * r * 0.56;
    const by = y + Math.sin(a) * r * 0.56;
    for (const s of [-1, 1]) {
      const ba = a + s * 0.58;
      pushSweptTube(
        b,
        [[bx, by, z], [bx + Math.cos(ba) * r * 0.34, by + Math.sin(ba) * r * 0.34, z + s * r * 0.08]],
        (u) => r * 0.075 * (1 - u * 0.65),
        { tubularSegs: 4, radialSegs: 4, color: col, glow: glow * 0.92 }
      );
    }
  }
  b.gball(0xffffff, glow * 1.15, r * 0.18, 1, x, y, z);
}

/**
 * Push a true 3D botanical dandelion seed (ribbed golden achene + slender rostrum stalk + 18-ray spherical pappus crown).
 * @param {import('./build.js').Builder} b
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} scale
 * @param {boolean} war
 */
export function pushDandelionSeed(b, x, y, z, scale, war) {
  const acheneCol = war ? 0xd874b8 : 0xc88832;
  const stalkCol = war ? 0xffa8e8 : 0xf6dc92;
  const rayCol = war ? 0xffe4fa : 0xfffdf0;
  // Ribbed teardrop achene seed body at bottom
  pushSweptTube(
    b,
    [[x, y - 0.095 * scale, z], [x, y - 0.055 * scale, z], [x, y - 0.020 * scale, z]],
    (u) => (0.010 + Math.sin(u * Math.PI) * 0.014) * scale,
    { tubularSegs: 8, radialSegs: 6, squareness: 0.18, color: acheneCol, glow: 1.25 }
  );
  // Slender beak stalk (`rostrum`) rising to the pappus hub
  pushSweptTube(
    b,
    [[x, y - 0.020 * scale, z], [x, y + 0.085 * scale, z]],
    () => 0.0042 * scale,
    { tubularSegs: 6, radialSegs: 5, color: stalkCol, glow: 1.65 }
  );
  // 18 delicate umbrella pappus rays fanning out from the hub!
  const hubY = y + 0.085 * scale;
  b.gball(rayCol, 2.25, 0.012 * scale, 1, x, hubY, z);
  for (let i = 0; i < 18; i++) {
    const ring = i < 6 ? 0 : 1;
    const idx = ring === 0 ? i : i - 6;
    const count = ring === 0 ? 6 : 12;
    const az = (idx / count) * TAU + ring * 0.26;
    const el = ring === 0 ? 0.62 : 0.28;
    const len = (ring === 0 ? 0.105 : 0.125) * scale;
    const rx = Math.cos(az) * Math.cos(el) * len;
    const rz = Math.sin(az) * Math.cos(el) * len;
    const ry = Math.sin(el) * len;
    pushSweptTube(
      b,
      [
        [x, hubY, z],
        [x + rx * 0.55, hubY + ry * 0.72, z + rz * 0.55],
        [x + rx, hubY + ry * 1.08, z + rz],
      ],
      (u) => lerp(0.0036, 0.0018, u) * scale,
      { tubularSegs: 6, radialSegs: 4, color: rayCol, glow: 1.95 }
    );
  }
}

/**
 * Create a live vertex-rippling circular liquid surface mesh (for simmering Dutch oven braise or poured morning tea).
 * @param {THREE.Material} mat
 * @param {{
 *   radius: number,
 *   y: number,
 *   centerHex: number,
 *   edgeHex: number,
 *   meniscusHex: number,
 *   crestHex: number,
 *   amp?: number,
 * }} opts
 */
export function createLiveLiquidSurface(mat, opts) {
  const rMax = opts.radius;
  const baseY = opts.y;
  const amp = opts.amp ?? 0.008;
  const geo = new THREE.RingGeometry(0.002, rMax, 56, 22);
  geo.deleteAttribute('uv');
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, baseY, 0);

  const pos = geo.attributes.position;
  const n = pos.count;
  const col = new Float32Array(n * 3);
  const baseCol = new Float32Array(n * 3);
  const fx = new Float32Array(n * 4);
  const tid = 0 + 32 * 2;

  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const u = clamp(Math.hypot(x, z) / rMax, 0, 1);
    const hex = u > 0.92 ? opts.meniscusHex : lerpHex(opts.centerHex, opts.edgeHex, Math.pow(u, 1.25));
    _c.setHex(hex);
    baseCol[i * 3] = col[i * 3] = _c.r;
    baseCol[i * 3 + 1] = col[i * 3 + 1] = _c.g;
    baseCol[i * 3 + 2] = col[i * 3 + 2] = _c.b;
    fx[i * 4] = x * 0.5;
    fx[i * 4 + 1] = z * 0.5;
    fx[i * 4 + 2] = tid;
    fx[i * 4 + 3] = 0;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aFx', new THREE.BufferAttribute(fx, 4));
  const nrmArr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) nrmArr[i * 3 + 1] = 1;
  const nrmAttr = new THREE.BufferAttribute(nrmArr, 3);
  geo.setAttribute('normal', nrmAttr);

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  _cCrest.setHex(opts.crestHex);
  const crR = _cCrest.r, crG = _cCrest.g, crB = _cCrest.b;

  /**
   * @param {number} t
   * @param {number} [stirX=0]
   * @param {number} [stirZ=0]
   * @param {number} [stirStrength=0]
   */
  const update = (t, stirX = 0, stirZ = 0, stirStrength = 0) => {
    const pa = pos.array;
    const ca = geo.attributes.color.array;
    for (let i = 0; i < n; i++) {
      const i3 = i * 3;
      const x = pa[i3], z = pa[i3 + 2];
      const rc = Math.hypot(x, z);
      const wall = Math.sin(clamp((1 - rc / rMax) * 3.2, 0, 1) * Math.PI * 0.5);
      const dxS = x - stirX, dzS = z - stirZ;
      const dStir = Math.hypot(dxS, dzS);
      const expStir = stirStrength !== 0 ? stirStrength * Math.exp(-dStir * 3.2) : 0;
      const phStir = dStir * 26 - t * 6.8;
      const ringWave = expStir * Math.cos(phStir);
      const phRad = rc * 14 - t * 3.2;
      const phDiag = x * 9 + z * 8 + t * 2.4;
      const simmer = Math.sin(phRad) * amp + Math.cos(phDiag) * amp * 0.55;
      const dy = (simmer + ringWave * amp * 2.2) * wall;
      pa[i3 + 1] = baseY + dy;

      // Analytical heightfield gradient -> smooth surface normal with zero triangle pass
      const invRc = rc > 1e-5 ? 1 / rc : 0;
      const dRad = 14 * Math.cos(phRad) * amp * invRc;
      const dDiag = -Math.sin(phDiag) * amp * 0.55;
      let dhx = dRad * x + dDiag * 9;
      let dhz = dRad * z + dDiag * 8;
      if (expStir !== 0 && dStir > 1e-5) {
        const dRw = -expStir * (26 * Math.sin(phStir) + 3.2 * Math.cos(phStir)) * amp * 2.2 / dStir;
        dhx += dRw * dxS;
        dhz += dRw * dzS;
      }
      const nx = -dhx * wall, nz = -dhz * wall;
      const invL = 1 / Math.hypot(nx, 1, nz);
      nrmArr[i3] = nx * invL;
      nrmArr[i3 + 1] = invL;
      nrmArr[i3 + 2] = nz * invL;

      const k = clamp(dy / (amp * 2.4), 0, 0.72);
      ca[i3] = baseCol[i3] + (crR - baseCol[i3]) * k;
      ca[i3 + 1] = baseCol[i3 + 1] + (crG - baseCol[i3 + 1]) * k;
      ca[i3 + 2] = baseCol[i3 + 2] + (crB - baseCol[i3 + 2]) * k;
    }
    pos.needsUpdate = true;
    nrmAttr.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
  };

  return { mesh, geo, update };
}

/**
 * Create a live-deforming Catmull-Rom tube mesh whose control points can be updated every frame (`updatePoints(pts)`).
 * Ideal for flexing giraffe necks, curling hatchling bodies, slackening catenary silk threads, and whipping cables!
 *
 * @param {THREE.Material} mat
 * @param {{
 *   tubularSegs?: number,
 *   radialSegs?: number,
 *   radiusFn: (u: number) => number,
 *   colorFn: (u: number, ang: number) => number,
 *   matClass?: number,
 *   detail?: number,
 *   glow?: number,
 *   sx?: number,
 *   sy?: number,
 *   upHint?: [number, number, number],
 *   castShadow?: boolean,
 * }} opts
 */
export function createDeformableTube(mat, opts) {
  const tSeg = opts.tubularSegs ?? 32;
  const rSeg = opts.radialSegs ?? 14;
  const sx = opts.sx ?? 1;
  const sy = opts.sy ?? 1;
  const glow = opts.glow ?? 0;
  const tid = glow ? 0 : (opts.detail ?? 0) + 32 * (opts.matClass ?? 6);
  const upHint = opts.upHint || [0, 1, 0];

  /** @type {number[]} */
  const us = [0, 0.015];
  for (let i = 0; i <= tSeg; i++) us.push(0.04 + (i / tSeg) * 0.92);
  us.push(0.985, 1.0);
  const rings = us.length;
  const cols = rSeg + 1;
  const vCount = rings * cols;

  const posArr = new Float32Array(vCount * 3);
  const nrmArr = new Float32Array(vCount * 3);
  const colArr = new Float32Array(vCount * 3);
  const fxArr = new Float32Array(vCount * 4);
  const cosLut = new Float32Array(cols);
  const sinLut = new Float32Array(cols);
  for (let j = 0; j < cols; j++) {
    const ang = (j / rSeg) * TAU;
    cosLut[j] = Math.cos(ang);
    sinLut[j] = Math.sin(ang);
  }
  const indices = [];

  for (let i = 0; i < rings; i++) {
    const uRaw = us[i];
    const u = i <= 1 ? 0 : i >= rings - 2 ? 1 : clamp((uRaw - 0.04) / 0.92, 0, 1);
    for (let j = 0; j < cols; j++) {
      const ang = (j / rSeg) * TAU;
      const idx = i * cols + j;
      _c.setHex(opts.colorFn(u, ang));
      const sh = glow ? glow : (0.92 + 0.08 * sinLut[j]);
      colArr[idx * 3] = _c.r * sh;
      colArr[idx * 3 + 1] = _c.g * sh;
      colArr[idx * 3 + 2] = _c.b * sh;
      fxArr[idx * 4] = u * 1.5;
      fxArr[idx * 4 + 1] = j / rSeg;
      fxArr[idx * 4 + 2] = tid;
      fxArr[idx * 4 + 3] = 0;
    }
  }
  for (let i = 0; i < rings - 1; i++) {
    for (let j = 0; j < rSeg; j++) {
      const a = i * cols + j, bI = a + 1, c = a + cols, d = c + 1;
      indices.push(a, bI, c, bI, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  const posAttr = new THREE.BufferAttribute(posArr, 3);
  const nrmAttr = new THREE.BufferAttribute(nrmArr, 3);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('normal', nrmAttr);
  geo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
  geo.setAttribute('aFx', new THREE.BufferAttribute(fxArr, 4));

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = opts.castShadow ?? !glow;
  mesh.receiveShadow = !glow;

  /** @type {THREE.Vector3[]} */
  const normals = Array.from({ length: rings }, () => new THREE.Vector3());
  /** @type {THREE.Vector3[]} */
  const binormals = Array.from({ length: rings }, () => new THREE.Vector3());
  /** @type {THREE.Vector3[]} */
  const tangents = Array.from({ length: rings }, () => new THREE.Vector3());
  /** @type {THREE.Vector3[]} */
  const centers = Array.from({ length: rings }, () => new THREE.Vector3());
  /** @type {Float32Array | null} */
  let prevPts = null;

  /**
   * Zero-allocation Catmull-Rom spline position & analytical tangent evaluator.
   * @param {Array<[number, number, number]>} pts
   * @param {number} u
   * @param {THREE.Vector3} outP
   * @param {THREE.Vector3} outT
   */
  const sampleSpline = (pts, u, outP, outT) => {
    const nSeg = pts.length - 1;
    const f = clamp(u, 0, 1) * nSeg;
    const seg = Math.min(nSeg - 1, Math.floor(f));
    const t = f - seg;
    const t2 = t * t, t3 = t2 * t;
    const p1 = pts[seg], p2 = pts[seg + 1];
    const p0x = seg > 0 ? pts[seg - 1][0] : 2 * p1[0] - p2[0];
    const p0y = seg > 0 ? pts[seg - 1][1] : 2 * p1[1] - p2[1];
    const p0z = seg > 0 ? pts[seg - 1][2] : 2 * p1[2] - p2[2];
    const p3x = seg + 2 < pts.length ? pts[seg + 2][0] : 2 * p2[0] - p1[0];
    const p3y = seg + 2 < pts.length ? pts[seg + 2][1] : 2 * p2[1] - p1[1];
    const p3z = seg + 2 < pts.length ? pts[seg + 2][2] : 2 * p2[2] - p1[2];

    const c0 = -0.5 * t3 + t2 - 0.5 * t;
    const c1 = 1.5 * t3 - 2.5 * t2 + 1.0;
    const c2 = -1.5 * t3 + 2.0 * t2 + 0.5 * t;
    const c3 = 0.5 * t3 - 0.5 * t2;
    outP.set(
      c0 * p0x + c1 * p1[0] + c2 * p2[0] + c3 * p3x,
      c0 * p0y + c1 * p1[1] + c2 * p2[1] + c3 * p3y,
      c0 * p0z + c1 * p1[2] + c2 * p2[2] + c3 * p3z
    );

    const d0 = -1.5 * t2 + 2.0 * t - 0.5;
    const d1 = 4.5 * t2 - 5.0 * t;
    const d2 = -4.5 * t2 + 4.0 * t + 0.5;
    const d3 = 1.5 * t2 - t;
    outT.set(
      d0 * p0x + d1 * p1[0] + d2 * p2[0] + d3 * p3x,
      d0 * p0y + d1 * p1[1] + d2 * p2[1] + d3 * p3y,
      d0 * p0z + d1 * p1[2] + d2 * p2[2] + d3 * p3z
    );
    if (outT.lengthSq() < 1e-10) outT.set(0, 1, 0);
    else outT.normalize();
  };

  /** @param {Array<[number, number, number]>} pts */
  const updatePoints = (pts) => {
    const needLen = pts.length * 3;
    if (!prevPts || prevPts.length !== needLen) {
      prevPts = new Float32Array(needLen);
      prevPts.fill(NaN);
    } else {
      let maxDiff = 0;
      for (let k = 0; k < pts.length; k++) {
        const b3 = k * 3;
        const dx = Math.abs(pts[k][0] - prevPts[b3]);
        const dy = Math.abs(pts[k][1] - prevPts[b3 + 1]);
        const dz = Math.abs(pts[k][2] - prevPts[b3 + 2]);
        if (dx > maxDiff) maxDiff = dx;
        if (dy > maxDiff) maxDiff = dy;
        if (dz > maxDiff) maxDiff = dz;
      }
      if (maxDiff < 1e-5) return;
    }
    for (let k = 0; k < pts.length; k++) {
      prevPts[k * 3] = pts[k][0];
      prevPts[k * 3 + 1] = pts[k][1];
      prevPts[k * 3 + 2] = pts[k][2];
    }

    _up.set(upHint[0], upHint[1], upHint[2]).normalize();
    for (let i = 0; i < rings; i++) {
      sampleSpline(pts, us[i], centers[i], tangents[i]);
      const t = tangents[i];
      if (i === 0) {
        if (Math.abs(t.dot(_up)) > 0.92) _up.set(1, 0, 0);
        _nrm.crossVectors(_up, t).normalize();
        _bin.crossVectors(t, _nrm).normalize();
      } else {
        _nrm.copy(normals[i - 1]);
        _ax.crossVectors(tangents[i - 1], t);
        const s = _ax.length();
        if (s > 1e-5) {
          _ax.multiplyScalar(1 / s);
          _nrm.applyAxisAngle(_ax, Math.asin(clamp(s, -1, 1))).normalize();
        }
        _bin.crossVectors(t, _nrm).normalize();
      }
      normals[i].copy(_nrm);
      binormals[i].copy(_bin);
    }

    const invSx = 1 / Math.max(0.05, sx);
    const invSy = 1 / Math.max(0.05, sy);
    for (let i = 0; i < rings; i++) {
      const uRaw = us[i];
      let capScale = 1;
      let u = clamp((uRaw - 0.04) / 0.92, 0, 1);
      let capPush = 0;
      let capNrm = 0;
      if (i === 0) { capScale = 0.002; u = 0; capPush = -opts.radiusFn(0) * 0.45; capNrm = -1; }
      else if (i === 1) { capScale = 0.68; u = 0; }
      else if (i === rings - 2) { capScale = 0.68; u = 1; }
      else if (i === rings - 1) { capScale = 0.002; u = 1; capPush = opts.radiusFn(1) * 0.45; capNrm = 1; }

      const rBase = Math.max(0.0005, opts.radiusFn(u) * capScale);
      const C = centers[i], N = normals[i], B = binormals[i], T = tangents[i];
      for (let j = 0; j < cols; j++) {
        const ca = cosLut[j], sa = sinLut[j];
        const lx = ca * rBase * sx;
        const ly = sa * rBase * sy;
        const idx3 = (i * cols + j) * 3;
        posArr[idx3] = C.x + N.x * lx + B.x * ly + T.x * capPush;
        posArr[idx3 + 1] = C.y + N.y * lx + B.y * ly + T.y * capPush;
        posArr[idx3 + 2] = C.z + N.z * lx + B.z * ly + T.z * capPush;

        if (capNrm !== 0) {
          nrmArr[idx3] = T.x * capNrm;
          nrmArr[idx3 + 1] = T.y * capNrm;
          nrmArr[idx3 + 2] = T.z * capNrm;
        } else {
          const rnx = ca * invSx, rny = sa * invSy;
          let nx = N.x * rnx + B.x * rny;
          let ny = N.y * rnx + B.y * rny;
          let nz = N.z * rnx + B.z * rny;
          const nl = Math.hypot(nx, ny, nz) || 1;
          nrmArr[idx3] = nx / nl;
          nrmArr[idx3 + 1] = ny / nl;
          nrmArr[idx3 + 2] = nz / nl;
        }
      }
    }
    posAttr.needsUpdate = true;
    nrmAttr.needsUpdate = true;
  };

  return { mesh, geo, updatePoints };
}
