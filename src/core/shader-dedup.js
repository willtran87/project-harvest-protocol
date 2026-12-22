// @ts-check
// Shader permutation deduplication, time-sliced texture uploads, and safe batched compilation.
// Replaces monolithic renderer.compileAsync(scene, camera) calls (which traverse thousands of
// meshes on one frame and can throw on disposed materials inside Three.js's isReady poll).
import * as THREE from 'three';

const _white = new THREE.Color(1, 1, 1);
const _defaultOBC = THREE.Material.prototype.onBeforeCompile;
const _shaderOBC = THREE.ShaderMaterial.prototype.onBeforeCompile;

/**
 * Background-tab-safe frame yield: waits for the next animation frame or falls back after `fallbackMs`
 * when the tab is hidden so loading never stalls.
 * @param {number} [fallbackMs=60]
 * @returns {Promise<void>}
 */
export function yieldFrame(fallbackMs = 60) {
  return new Promise((res) => {
    let done = false;
    const go = () => { if (!done) { done = true; res(); } };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => setTimeout(go, 0));
    setTimeout(go, fallbackMs);
  });
}

/**
 * Fast 32-bit FNV-1a string hash for GLSL source and onBeforeCompile deduplication.
 * @param {string} str
 * @returns {string}
 */
function hashStr(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/** @type {WeakMap<Function, string>} */
const _obcHash = new WeakMap();
/** @param {any} fn */
function obcTag(fn) {
  if (!fn || fn === _defaultOBC || fn === _shaderOBC) return '';
  let h = _obcHash.get(fn);
  if (h === undefined) {
    h = hashStr(String(fn));
    _obcHash.set(fn, h);
  }
  return h;
}

/** @param {any} o */
const isDrawable = (o) => !!(o && (o.isMesh || o.isLine || o.isPoints || o.isSprite));

/**
 * Deterministic key covering every object, geometry-attribute, and material parameter that selects a
 * distinct WebGL shader program in Three.js.
 * @param {any} obj
 * @param {any} mat
 * @returns {string}
 */
export function shaderPermutationKey(obj, mat) {
  const kind = obj.isSkinnedMesh
    ? 'S'
    : obj.isInstancedMesh
      ? (obj.instanceColor ? 'IC' : 'I')
      : obj.isLineSegments
        ? 'LS'
        : obj.isLine
          ? 'L'
          : obj.isPoints
            ? 'P'
            : obj.isSprite
              ? 'Sp'
              : 'M';
  const geo = obj.geometry;
  const attrs = geo && geo.attributes;
  let geoBits = 0;
  if (attrs) {
    if (attrs.normal) geoBits |= 1;
    if (attrs.color) geoBits |= attrs.color.itemSize === 4 ? 4 : 2;
    if (attrs.uv) geoBits |= 8;
    if (attrs.uv1) geoBits |= 16;
    if (attrs.tangent) geoBits |= 32;
    if (geo.morphAttributes && geo.morphAttributes.position && geo.morphAttributes.position.length) geoBits |= 64;
  }
  const objBits = (obj.receiveShadow ? 1 : 0)
    | (obj.morphTargetInfluences && obj.morphTargetInfluences.length ? 2 : 0);

  let matBits = 0;
  if (mat.transparent) matBits |= 1;
  if (mat.forceSinglePass) matBits |= 2;
  if (mat.depthWrite) matBits |= 4;
  if (mat.depthTest) matBits |= 8;
  if (mat.alphaTest > 0) matBits |= 16;
  if (mat.vertexColors) matBits |= 32;
  if (mat.fog) matBits |= 64;
  if (mat.toneMapped) matBits |= 128;
  if (mat.flatShading) matBits |= 256;
  if (mat.dithering) matBits |= 512;
  if (mat.wireframe) matBits |= 1024;
  if (mat.premultipliedAlpha) matBits |= 2048;
  if (mat.sizeAttenuation) matBits |= 4096;
  if (mat.vertexAlphas) matBits |= 8192;

  let texBits = 0;
  if (mat.map) texBits |= 1;
  if (mat.alphaMap) texBits |= 2;
  if (mat.aoMap) texBits |= 4;
  if (mat.bumpMap) texBits |= 8;
  if (mat.normalMap) texBits |= 16;
  if (mat.emissiveMap) texBits |= 32;
  if (mat.envMap) texBits |= 64;
  if (mat.gradientMap) texBits |= 128;
  if (mat.matcap) texBits |= 256;
  if (mat.roughnessMap) texBits |= 512;
  if (mat.metalnessMap) texBits |= 1024;
  if (mat.specularMap) texBits |= 2048;
  if (mat.lightMap) texBits |= 4096;
  if (mat.displacementMap) texBits |= 8192;

  const ck = typeof mat.customProgramCacheKey === 'function' ? String(mat.customProgramCacheKey() || '') : '';
  const obc = obcTag(mat.onBeforeCompile);
  let extra = '';
  if (mat.isShaderMaterial || mat.isRawShaderMaterial) {
    extra = '|sh:' + hashStr(String(mat.vertexShader || '')) + ':' + hashStr(String(mat.fragmentShader || '')) + ':' + (mat.glslVersion || '');
  }
  if (mat.defines) {
    const dk = Object.keys(mat.defines).sort();
    if (dk.length) {
      let ds = '|df:';
      for (let i = 0; i < dk.length; i++) ds += dk[i] + '=' + mat.defines[dk[i]] + ';';
      extra += ds;
    }
  }
  return `${kind}|${objBits}|${geoBits}|${mat.type}|s${mat.side}|b${mat.blending}|dp${mat.depthPacking || 0}|${matBits}|t${texBits}|c${ck}|o${obc}${extra}`;
}

/**
 * Deterministic key covering Three.js's shadow-map depth pass shader permutations.
 * @param {any} obj
 * @param {any} mat
 * @returns {string}
 */
export function shadowPermutationKey(obj, mat) {
  const kind = obj.isSkinnedMesh
    ? 'S'
    : obj.isInstancedMesh
      ? (obj.instanceColor ? 'IC' : 'I')
      : 'M';
  const dm = obj.customDepthMaterial ? obj.customDepthMaterial.uuid : '';
  const morph = obj.morphTargetInfluences && obj.morphTargetInfluences.length ? 1 : 0;
  const side = mat ? mat.side : THREE.FrontSide;
  const alpha = mat && mat.alphaTest > 0 ? (mat.map ? 2 : 1) : 0;
  const aMap = mat && mat.alphaMap ? 1 : 0;
  const disp = mat && mat.displacementMap ? 1 : 0;
  const wire = mat && mat.wireframe ? 1 : 0;
  return `${kind}|${morph}|s${side}|a${alpha}|am${aMap}|d${disp}|w${wire}|cd${dm}`;
}

/**
 * Collect unique textures from a material (standard slots + ShaderMaterial uniforms).
 * @param {any} mat
 * @param {Set<THREE.Texture>} textures
 */
function collectMaterialTextures(mat, textures) {
  if (!mat) return;
  if (mat.map && mat.map.isTexture) textures.add(mat.map);
  if (mat.alphaMap && mat.alphaMap.isTexture) textures.add(mat.alphaMap);
  if (mat.aoMap && mat.aoMap.isTexture) textures.add(mat.aoMap);
  if (mat.bumpMap && mat.bumpMap.isTexture) textures.add(mat.bumpMap);
  if (mat.normalMap && mat.normalMap.isTexture) textures.add(mat.normalMap);
  if (mat.emissiveMap && mat.emissiveMap.isTexture) textures.add(mat.emissiveMap);
  if (mat.envMap && mat.envMap.isTexture) textures.add(mat.envMap);
  if (mat.gradientMap && mat.gradientMap.isTexture) textures.add(mat.gradientMap);
  if (mat.matcap && mat.matcap.isTexture) textures.add(mat.matcap);
  if (mat.roughnessMap && mat.roughnessMap.isTexture) textures.add(mat.roughnessMap);
  if (mat.metalnessMap && mat.metalnessMap.isTexture) textures.add(mat.metalnessMap);
  if (mat.specularMap && mat.specularMap.isTexture) textures.add(mat.specularMap);
  if (mat.lightMap && mat.lightMap.isTexture) textures.add(mat.lightMap);
  if (mat.displacementMap && mat.displacementMap.isTexture) textures.add(mat.displacementMap);
  if (mat.uniforms) {
    for (const k in mat.uniforms) {
      const v = mat.uniforms[k] && mat.uniforms[k].value;
      if (v && v.isTexture) textures.add(v);
    }
  }
}

/**
 * Build a lightweight non-owning compile proxy matching `obj`'s WebGL shader permutation without
 * reparenting or toggling visibility on `obj`.
 * @param {any} obj
 * @param {any} mat
 * @param {THREE.InstancedMesh[]} ownedInstanced
 * @returns {THREE.Object3D}
 */
function makeCompileProxy(obj, mat, ownedInstanced) {
  /** @type {any} */ let proxy;
  if (obj.isSkinnedMesh) {
    proxy = new THREE.SkinnedMesh(obj.geometry, mat);
    if (obj.skeleton) proxy.bind(obj.skeleton, obj.bindMatrix);
  } else if (obj.isInstancedMesh) {
    proxy = new THREE.InstancedMesh(obj.geometry, mat, 1);
    if (obj.instanceColor) proxy.setColorAt(0, _white);
    ownedInstanced.push(proxy);
  } else if (obj.isLineSegments) {
    proxy = new THREE.LineSegments(obj.geometry, mat);
  } else if (obj.isLine) {
    proxy = new THREE.Line(obj.geometry, mat);
  } else if (obj.isPoints) {
    proxy = new THREE.Points(obj.geometry, mat);
  } else if (obj.isSprite) {
    proxy = new THREE.Sprite(mat);
  } else {
    proxy = new THREE.Mesh(obj.geometry, mat);
  }
  proxy.receiveShadow = !!obj.receiveShadow;
  proxy.castShadow = !!obj.castShadow;
  proxy.layers.mask = obj.layers.mask;
  proxy.frustumCulled = false;
  if (obj.morphTargetInfluences) proxy.morphTargetInfluences = obj.morphTargetInfluences;
  return proxy;
}

/**
 * Traverse `root`, deduplicate compile targets by actual WebGL shader permutation, and gather
 * unique textures (including bone textures for skinned meshes).
 * @param {THREE.Object3D} root
 * @param {Set<string>} [seenKeys]
 * @param {{ layerMask?: number, includeHidden?: boolean }} [opts]
 */
export function collectCompileTargets(root, seenKeys = new Set(), opts = {}) {
  const layerMask = opts.layerMask ?? 3;
  const includeHidden = opts.includeHidden !== false;
  /** @type {THREE.Object3D[]} */ const proxies = [];
  /** @type {Set<THREE.Texture>} */ const textures = new Set();
  /** @type {THREE.InstancedMesh[]} */ const ownedInstanced = [];
  /** @type {any} */ let firstSkinned = null;
  let totalDrawables = 0;

  const walk = (/** @type {any} */ o) => {
    if (!o || o.isLight) return;
    if (!includeHidden && !o.visible) return;
    if (isDrawable(o) && o.material && (layerMask === 0 || (o.layers.mask & layerMask))) {
      if (o.isSkinnedMesh && o.skeleton) {
        if (!firstSkinned) firstSkinned = o;
        if (!o.skeleton.boneTexture && typeof o.skeleton.computeBoneTexture === 'function') {
          o.skeleton.computeBoneTexture();
        }
        o.skeleton.update();
        if (o.skeleton.boneTexture) textures.add(o.skeleton.boneTexture);
      }
      const validGeo = o.isSprite || (o.geometry && o.geometry.attributes && o.geometry.attributes.position);
      if (validGeo) {
        totalDrawables++;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (let i = 0; i < mats.length; i++) {
          const mat = mats[i];
          if (!mat) continue;
          collectMaterialTextures(mat, textures);
          const key = shaderPermutationKey(o, mat);
          if (!seenKeys.has(key)) {
            seenKeys.add(key);
            proxies.push(makeCompileProxy(o, mat, ownedInstanced));
          }
        }
      }
    }
    const kids = o.children;
    if (kids) for (let i = 0; i < kids.length; i++) walk(kids[i]);
  };
  walk(root);

  return { proxies, textures, firstSkinned, totalDrawables, ownedInstanced };
}

/**
 * Dispose temporary per-instance buffers created for InstancedMesh compile proxies.
 * @param {THREE.InstancedMesh[]} ownedInstanced
 */
export function disposeCompileProxies(ownedInstanced) {
  for (let i = 0; i < ownedInstanced.length; i++) {
    ownedInstanced[i].dispose();
  }
  ownedInstanced.length = 0;
}

/**
 * Upload textures via `renderer.initTexture` in time-sliced batches so mipmap uploads never stall the GPU.
 * @param {THREE.WebGLRenderer} renderer
 * @param {Iterable<THREE.Texture>} textures
 * @param {{ budgetMs?: number, yieldFn?: () => Promise<void> }} [opts]
 */
export async function initTexturesBatched(renderer, textures, opts = {}) {
  if (!renderer || typeof renderer.initTexture !== 'function') return 0;
  const budgetMs = opts.budgetMs ?? 6;
  const yfn = opts.yieldFn || yieldFrame;
  let uploaded = 0;
  let t0 = performance.now();
  for (const tex of textures) {
    if (!tex || !tex.isTexture) continue;
    try { renderer.initTexture(tex); uploaded++; } catch (e) { /* best-effort upload */ }
    if (performance.now() - t0 > budgetMs) {
      await yfn();
      t0 = performance.now();
    }
  }
  return uploaded;
}

/** @type {WeakSet<object>} */
const _readyPrograms = new WeakSet();

/**
 * Safely poll Three.js's WebGL program list for parallel compile completion.
 * Unlike Three.js's built-in compileAsync, this skips null/disposed/already-ready entries
 * so it never throws `isReady` errors or triggers deleted-program WebGL warnings.
 * @param {THREE.WebGLRenderer} renderer
 * @param {number} startIndex
 * @param {{ maxTries?: number, pollMs?: number }} [opts]
 * @returns {Promise<void>}
 */
export function waitProgramsReady(renderer, startIndex, opts = {}) {
  const progs = renderer && renderer.info && renderer.info.programs
    ? renderer.info.programs.slice(Math.max(0, startIndex))
    : [];
  if (!progs.length) return Promise.resolve();
  const maxTries = opts.maxTries ?? 240;
  const pollMs = opts.pollMs ?? 12;
  return new Promise((resolve) => {
    let tries = 0;
    const poll = () => {
      if (++tries < maxTries) {
        for (let i = 0; i < progs.length; i++) {
          const pg = /** @type {any} */ (progs[i]);
          if (!pg || _readyPrograms.has(pg) || pg.program === null || pg.usedTimes === 0) continue;
          if (typeof pg.isReady === 'function') {
            try {
              if (!pg.isReady()) {
                setTimeout(poll, pollMs);
                return;
              }
              _readyPrograms.add(pg);
            } catch (e) { _readyPrograms.add(pg); /* disposed program */ }
          }
        }
      }
      resolve();
    };
    poll();
  });
}

/**
 * Synchronously kick off shader compilation for deduplicated proxies without mutating `targetScene`.
 * Returns a safe `wait` promise that resolves once all newly queued programs report `isReady()`.
 * @param {THREE.WebGLRenderer} renderer
 * @param {{ proxies: THREE.Object3D[], ownedInstanced: THREE.InstancedMesh[] }} targets
 * @param {THREE.Camera} camera
 * @param {THREE.Scene} targetScene
 * @param {{ renderTarget?: THREE.WebGLRenderTarget | null, layerMask?: number }} [opts]
 */
export function compileBatchSync(renderer, targets, camera, targetScene, opts = {}) {
  if (!renderer || !targets || !targets.proxies.length) {
    if (targets && targets.ownedInstanced) disposeCompileProxies(targets.ownedInstanced);
    return { compiled: 0, wait: Promise.resolve() };
  }
  const prevRt = renderer.getRenderTarget();
  const prevMask = camera.layers.mask;
  const pStart = renderer.info.programs ? renderer.info.programs.length : 0;
  const group = new THREE.Group();
  for (let i = 0; i < targets.proxies.length; i++) group.add(targets.proxies[i]);
  try {
    if (opts.layerMask !== undefined) camera.layers.mask = opts.layerMask;
    if (opts.renderTarget !== undefined) renderer.setRenderTarget(opts.renderTarget);
    renderer.compile(group, camera, targetScene);
  } finally {
    if (opts.renderTarget !== undefined) renderer.setRenderTarget(prevRt);
    camera.layers.mask = prevMask;
    disposeCompileProxies(targets.ownedInstanced);
  }
  return { compiled: targets.proxies.length, wait: waitProgramsReady(renderer, pStart) };
}

/**
 * Compile deduplicated shader targets in small time-budgeted batches, yielding only when a batch
 * actually exceeds `budgetMs`, then wait safely for parallel shader linking.
 * @param {THREE.WebGLRenderer} renderer
 * @param {{ proxies: THREE.Object3D[], ownedInstanced: THREE.InstancedMesh[], totalDrawables: number }} targets
 * @param {THREE.Camera} camera
 * @param {THREE.Scene} targetScene
 * @param {{ batchSize?: number, budgetMs?: number, renderTarget?: THREE.WebGLRenderTarget | null, layerMask?: number, yieldFn?: () => Promise<void> }} [opts]
 */
export async function compileBatchedAsync(renderer, targets, camera, targetScene, opts = {}) {
  if (!renderer || !targets || !targets.proxies.length) {
    if (targets && targets.ownedInstanced) disposeCompileProxies(targets.ownedInstanced);
    return { compiled: 0, total: targets ? targets.totalDrawables : 0, programsAdded: 0 };
  }
  const batchSize = opts.batchSize ?? 6;
  const budgetMs = opts.budgetMs ?? 8;
  const yfn = opts.yieldFn || yieldFrame;
  const proxies = targets.proxies;
  const pStart = renderer.info.programs ? renderer.info.programs.length : 0;
  const group = new THREE.Group();
  let t0 = performance.now();

  try {
    for (let i = 0; i < proxies.length; i += batchSize) {
      group.children.length = 0;
      const end = Math.min(proxies.length, i + batchSize);
      for (let j = i; j < end; j++) {
        const p = proxies[j];
        p.parent = group;
        group.children.push(p);
      }
      const prevRt = renderer.getRenderTarget();
      const prevMask = camera.layers.mask;
      try {
        if (opts.layerMask !== undefined) camera.layers.mask = opts.layerMask;
        if (opts.renderTarget !== undefined) renderer.setRenderTarget(opts.renderTarget);
        renderer.compile(group, camera, targetScene);
      } finally {
        if (opts.renderTarget !== undefined) renderer.setRenderTarget(prevRt);
        camera.layers.mask = prevMask;
        for (let j = 0; j < group.children.length; j++) group.children[j].parent = null;
        group.children.length = 0;
      }
      if (end < proxies.length && performance.now() - t0 > budgetMs) {
        await yfn();
        t0 = performance.now();
      }
    }
  } finally {
    disposeCompileProxies(targets.ownedInstanced);
  }
  await waitProgramsReady(renderer, pStart);
  const pEnd = renderer.info.programs ? renderer.info.programs.length : pStart;
  return { compiled: proxies.length, total: targets.totalDrawables, programsAdded: pEnd - pStart };
}
