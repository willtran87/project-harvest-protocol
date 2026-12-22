// @ts-check
// Unit & regression tests for the 3D performance optimizations:
//   - indexed procedural geometry, winding flip, Uint16/Uint32 merge, static freezing (src/gfx/geo-index.js, src/gfx/build.js)
//   - shader & shadow permutation deduplication and safe parallel compile polling (src/core/shader-dedup.js)
//   - indexed staged-damage scarring isolation & duplicate-frame strip-plan reuse (src/mech/bake.js)
//   - precomputed flat-array arena SDF equivalence across all shapes (src/game/world-shapes.js)
//   - unified 10-PointLight budget (src/gfx/fx.js)
import assert from 'node:assert/strict';
import * as THREE from 'three';

// Minimal headless canvas shim for procedural texture builders (matches tests/gait-audit.mjs)
const _ctx = new Proxy({}, { get: (_t, k) => (k === 'getImageData' || k === 'createImageData' ? (_x, _y, w, h) => ({ data: new Uint8ClampedArray((w || 1) * (h || 1) * 4) }) : typeof k === 'string' && /^(create|measure)/.test(k) ? () => new Proxy({}, { get: () => () => {} }) : typeof k === 'string' ? () => {} : undefined), set: () => true });
/** @type {any} */ (globalThis).document = { createElement: () => ({ width: 32, height: 32, getContext: () => _ctx, style: {} }) };
/** @type {any} */ (globalThis).window = globalThis;

const { ensureIndexed, indexedIcosahedron, flipWinding, mergeIndexed, freezeStatic } = await import('../src/gfx/geo-index.js');
const { Builder, toonMat, BASE_PAL } = await import('../src/gfx/build.js');
const { shaderPermutationKey, shadowPermutationKey, collectCompileTargets, disposeCompileProxies, waitProgramsReady } = await import('../src/core/shader-dedup.js');
const { bakeMech, skinMech, planAhead, copyStripPlan, stripMech, skinTick, stripStats, unskinMech } = await import('../src/mech/bake.js');
const { Mech } = await import('../src/mech/mech.js');
const { ENEMY_DEFS, enemyPal } = await import('../src/data/enemy-defs.js');
const { setTheme } = await import('../src/core/theme.js');
const { makeShape } = await import('../src/game/world-shapes.js');
const { Fx } = await import('../src/gfx/fx.js');

// 1. geo-index.js: indexedIcosahedron, ensureIndexed, flipWinding, mergeIndexed, freezeStatic
{
  const g0 = indexedIcosahedron(1, 0);
  const g1 = indexedIcosahedron(1, 1);
  const g2 = indexedIcosahedron(1, 2);
  assert.ok(g0.index && g1.index && g2.index, 'all icosahedron details are indexed');
  assert.equal(g0.attributes.position.count, 60, 'detail=0 stays flat-faceted (20 tris * 3)');
  assert.equal(g1.attributes.position.count, 42, 'detail=1 welds smoothly to 42 unique verts (80 tris)');
  assert.equal(g2.attributes.position.count, 92, 'detail=2 welds smoothly to 92 unique verts (180 tris)');
  const n1 = g1.attributes.normal.array;
  for (let i = 0; i < n1.length; i += 3) {
    const len = Math.hypot(n1[i], n1[i + 1], n1[i + 2]);
    assert.ok(Math.abs(len - 1) < 1e-4, 'welded icosahedron normal must be unit-length');
  }
  g0.dispose(); g1.dispose(); g2.dispose();

  // Builder output stays indexed with V/T < 1.8 and preserves hullVerts/hullIndices split when deco() is used
  const b = new Builder({ ...BASE_PAL, A: 0x336699, B: 0x99ccff, G: 0xffaa00 });
  b.box('A', 2, 1.5, 1, 0, 0.75, 0);
  b.cyl('B', 0.4, 0.5, 1.2, 10, 1.2, 0.6, 0);
  b.ball('A', 0.6, 1, -1.2, 0.6, 0);
  b.torus('B', 0.5, 0.12, 0, 1.8, 0, Math.PI / 2, 0, 0, 12);
  b.deco(true); b.box('B', 0.2, 0.2, 0.2, 0, 2.0, 0); b.deco(false);
  b.gball('G', 1.8, 0.2, 1, 0, 2.2, 0);
  const group = b.build();
  const solidMesh = /** @type {THREE.Mesh} */ (group.userData.solid);
  assert.ok(solidMesh && solidMesh.geometry.index, 'Builder solid mesh must be indexed');
  const vCount = solidMesh.geometry.attributes.position.count;
  const tCount = solidMesh.geometry.index.count / 3;
  assert.ok(vCount / tCount < 1.8, `Builder V/T ratio ${vCount / tCount} should stay well below 3.0`);
  assert.ok(solidMesh.userData.hullVerts > 0 && solidMesh.userData.hullVerts < vCount, 'hullVerts records hull/deco vertex split');
  assert.ok(solidMesh.userData.hullIndices > 0 && solidMesh.userData.hullIndices < solidMesh.geometry.index.count, 'hullIndices records hull/deco index split');
  group.traverse((o) => { const m = /** @type {any} */ (o); if (m.geometry) m.geometry.dispose(); });

  // flipWinding is an exact involution on indexed geometry
  const box = new THREE.BoxGeometry(1, 1, 1);
  const origIdx = Array.from(box.index ? box.index.array : []);
  flipWinding(box);
  const flippedIdx = Array.from(box.index ? box.index.array : []);
  assert.notDeepEqual(flippedIdx, origIdx, 'flipWinding modifies triangle winding');
  assert.equal(flippedIdx[1], origIdx[2]);
  assert.equal(flippedIdx[2], origIdx[1]);
  flipWinding(box);
  assert.deepEqual(Array.from(box.index ? box.index.array : []), origIdx, 'double flipWinding restores original winding');
  box.dispose();

  // mergeIndexed keeps Uint16 below 65535 verts and promotes to Uint32 above 65535 verts
  const b1 = new THREE.BoxGeometry(1, 1, 1);
  const b2 = new THREE.BoxGeometry(1, 1, 1);
  const smallMerged = mergeIndexed([b1, b2]);
  assert.ok(smallMerged && smallMerged.index && smallMerged.index.array instanceof Uint16Array, 'small merge stays Uint16');
  assert.equal(smallMerged.attributes.position.count, 48);
  assert.equal(smallMerged.index.count, 72);
  smallMerged.dispose(); b1.dispose(); b2.dispose();

  const makeChunk = (nv) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array([0, 1, 2]), 1));
    return g;
  };
  const big1 = makeChunk(40000);
  const big2 = makeChunk(30000);
  const bigMerged = mergeIndexed([big1, big2]);
  assert.ok(bigMerged && bigMerged.index && bigMerged.index.array instanceof Uint32Array, 'merge > 65535 verts promotes to Uint32');
  assert.equal(bigMerged.index.array[3], 40000, 'second geometry index offset preserved in Uint32');
  bigMerged.dispose(); big1.dispose(); big2.dispose();

  // ensureIndexed adds trivial index to non-indexed geometry
  const raw = new THREE.BufferGeometry();
  raw.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
  ensureIndexed(raw);
  assert.ok(raw.index && raw.index.count === 3);
  raw.dispose();

  // freezeStatic freezes static meshes and skips dyn/turns/moving subtrees
  const root = new THREE.Group();
  const staticMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
  const dynGroup = new THREE.Group();
  dynGroup.userData.dyn = true;
  const dynChild = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
  dynGroup.add(dynChild);
  const turnMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
  turnMesh.userData.turns = true;
  root.add(staticMesh, dynGroup, turnMesh);
  freezeStatic(root);
  assert.equal(staticMesh.matrixAutoUpdate, false, 'static mesh frozen');
  assert.equal(dynGroup.matrixAutoUpdate, true, 'dyn group stays dynamic');
  assert.equal(dynChild.matrixAutoUpdate, true, 'child of dyn group stays dynamic');
  assert.equal(turnMesh.matrixAutoUpdate, true, 'turns mesh stays dynamic');
  staticMesh.geometry.dispose(); dynChild.geometry.dispose(); turnMesh.geometry.dispose();
}

// 2. shader-dedup.js: permutation key discrimination, collectCompileTargets deduplication, safe waitProgramsReady
{
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mA = toonMat();
  const mB = toonMat();
  const meshA = new THREE.Mesh(geo, mA);
  const meshB = new THREE.Mesh(geo, mB);
  assert.equal(shaderPermutationKey(meshA, mA), shaderPermutationKey(meshB, mB), 'identical toon materials share one permutation key');

  const mTrans = new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide });
  mTrans.forceSinglePass = true;
  const kSingle = shaderPermutationKey(meshA, mTrans);
  mTrans.forceSinglePass = false;
  const kDouble = shaderPermutationKey(meshA, mTrans);
  assert.notEqual(kSingle, kDouble, 'forceSinglePass flips shader permutation key');

  const inst = new THREE.InstancedMesh(geo, mA, 4);
  const kInst = shaderPermutationKey(inst, mA);
  assert.notEqual(kInst, shaderPermutationKey(meshA, mA), 'InstancedMesh has distinct key from Mesh');
  inst.setColorAt(0, new THREE.Color(1, 0, 0));
  assert.notEqual(shaderPermutationKey(inst, mA), kInst, 'instanceColor has distinct key');

  const sh1 = new THREE.ShaderMaterial({ vertexShader: 'void main(){}', fragmentShader: 'void main(){gl_FragColor=vec4(1.);}', defines: { A: 1 } });
  const sh2 = new THREE.ShaderMaterial({ vertexShader: 'void main(){}', fragmentShader: 'void main(){gl_FragColor=vec4(1.);}', defines: { A: 2 } });
  assert.notEqual(shaderPermutationKey(meshA, sh1), shaderPermutationKey(meshA, sh2), 'ShaderMaterial defines distinguish keys');

  assert.notEqual(shadowPermutationKey(meshA, mA), shadowPermutationKey(inst, mA), 'shadow key distinguishes InstancedMesh');

  const sc = new THREE.Scene();
  const tex = new THREE.DataTexture(new Uint8Array(16), 2, 2);
  const mTex = new THREE.MeshBasicMaterial({ map: tex });
  for (let i = 0; i < 40; i++) sc.add(new THREE.Mesh(geo, i < 30 ? mA : mTex));
  const targets = collectCompileTargets(sc, new Set(), { layerMask: 3, includeHidden: true });
  assert.equal(targets.totalDrawables, 40);
  assert.equal(targets.proxies.length, 2, '40 meshes across 2 permutations deduplicate to 2 compile proxies');
  assert.ok(targets.textures.has(tex), 'material texture collected');
  disposeCompileProxies(targets.ownedInstanced);

  // waitProgramsReady handles null / throwing / ready entries cleanly
  let polls = 0;
  const fakeRenderer = /** @type {any} */ ({
    info: {
      programs: [
        null,
        { isReady() { throw new Error('disposed'); } },
        { isReady() { return ++polls >= 2; } },
      ],
    },
  });
  await waitProgramsReady(fakeRenderer, 0, { maxTries: 10, pollMs: 1 });
  assert.ok(polls >= 2, 'waitProgramsReady polls until non-disposed program reports ready');

  geo.dispose(); inst.dispose(); mA.dispose(); mB.dispose(); mTrans.dispose(); mTex.dispose(); sh1.dispose(); sh2.dispose(); tex.dispose();
}

// 3. bake.js: indexed staged-damage scarring isolation & copyStripPlan reuse
{
  setTheme('horror');
  const def = ENEMY_DEFS.grunt;
  const pal = enemyPal('grunt', true);
  const m1 = new Mech(def.lo, pal, { scale: def.scale, sleeper: true });
  const m2 = new Mech(def.lo, pal, { scale: def.scale, sleeper: true });
  const REST = { x: 0, z: 0, y: 0, heading: 0, aim: 0, vx: 0, vz: 0, alert: false, aimDist: 12 };
  m1.place(0, 0, 0); m2.place(0, 0, 0);
  m1.update(1 / 60, REST); m2.update(1 / 60, REST);
  bakeMech(m1); skinMech(m1);
  bakeMech(m2); skinMech(m2);
  assert.ok(m1._skin && m2._skin, 'both hostile grunts skin cleanly');
  for (let i = 0; i < 400 && !planAhead(m1, 50); i++) { /* finish plan + arrange */ }
  assert.ok(m1._plan && m1._skin.cut, 'frame 1 completes staged-damage plan');

  const copied = copyStripPlan(m2, m1);
  assert.equal(copied, true, 'copyStripPlan succeeds for identical sibling grunt');
  for (let i = 0; i < 400 && !planAhead(m2, 50); i++) { /* arrange only */ }
  assert.ok(m2._skin.cut, 'frame 2 completes arrange using copied plan');

  const st1 = stripStats(m1);
  const st2 = stripStats(m2);
  assert.ok(st1 && st2, 'stripStats available for both frames');
  assert.deepEqual(st2.at, st1.at, 'copied plan produces identical triangle counts at every break 0..3');

  // Verify indexed skinned mesh keeps scars isolated to dedicated scarBase vertices
  const solidSm = m1._skin.meshes.find((sm) => sm.material === m1.mat && sm.userData.scar);
  assert.ok(solidSm && solidSm.geometry.index, 'skinned solid mesh remains indexed');
  const sBase = solidSm.userData.scarBase;
  assert.ok(typeof sBase === 'number' && sBase > 0, 'indexed scarred mesh allocates dedicated scarBase vertices');
  const colArr = solidSm.geometry.attributes.color.array;
  const beforeUnscarred = colArr.slice(0, sBase * 3);
  stripMech(m1, 3);
  skinTick(m1);
  assert.equal(m1._skin.shown, 3, 'break 3 applied');
  for (let i = 0; i < beforeUnscarred.length; i++) {
    assert.equal(colArr[i], beforeUnscarred[i], 'scarring must never bleed into shared unscarred vertices');
  }

  // copyStripPlan safely refuses mismatched geometry/bone counts
  const heavyDef = ENEMY_DEFS.heavy || ENEMY_DEFS.shield;
  const mOther = new Mech(heavyDef.lo, enemyPal('heavy', true), { scale: heavyDef.scale, sleeper: true });
  mOther.place(0, 0, 0); mOther.update(1 / 60, REST);
  bakeMech(mOther); skinMech(mOther);
  assert.equal(copyStripPlan(mOther, m1), false, 'copyStripPlan rejects different frame archetypes');

  unskinMech(m1); unskinMech(m2); unskinMech(mOther);
  m1.dispose(); m2.dispose(); mOther.dispose();
  setTheme('cozy');
}

// 4. world-shapes.js: flat typed-array SDF matches reference Math.hypot formula across all arena shapes
{
  const kinds = ['trail', 'islands', 'lake', 'ell', 'cross', 'pier', 'crescent', 'arena', 'bowl'];
  const refSdx = (prims, h, seed, x, z) => {
    const s1 = seed * 0.37, s2 = seed * 0.71;
    let m = -1e9;
    for (let i = 0; i < prims.length; i++) {
      const p = prims[i]; let v;
      switch (p[0]) {
        case 0: v = p[3] - Math.hypot(x - p[1], z - p[2]); break;
        case 1: { const ax = p[1], az = p[2], bx = p[3] - ax, bz = p[4] - az; let t = ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1); t = t < 0 ? 0 : t > 1 ? 1 : t; v = p[5] - Math.hypot(x - ax - bx * t, z - az - bz * t); break; }
        case 2: { const d = Math.hypot(x - p[1], z - p[2]); v = Math.min(d - p[3], p[4] - d); break; }
        case 3: { const d = Math.max(Math.abs(x), Math.abs(z)); v = Math.min(d - p[1], p[2] - d); break; }
        case 4: v = Math.min(p[3] - Math.abs(x - p[1]), p[4] - Math.abs(z - p[2])); break;
        default: v = Math.min(p[1] - Math.hypot(x, z), Math.hypot(x - p[2], z) - p[3]);
      }
      if (v > m) m = v;
    }
    m += Math.sin(x * 0.23 + s1) * 0.3 + Math.sin(z * 0.19 + s2) * 0.3 + Math.sin((x + z) * 0.11 + s1) * 0.25 - 0.3;
    return Math.min(m, h - 1.2 - Math.max(Math.abs(x), Math.abs(z)));
  };
  let maxErr = 0;
  for (const kind of kinds) {
    const h = 44, seed = 7;
    const shape = makeShape(kind, h, seed, { center: [0, 0], spawn: [0, 12] });
    for (let x = -40; x <= 40; x += 8) {
      for (let z = -40; z <= 40; z += 8) {
        const got = shape.sd(x, z);
        const exp = refSdx(shape.prims, h, seed, x, z);
        assert.ok(Number.isFinite(got), `${kind} sd(${x},${z}) must be finite`);
        const err = Math.abs(got - exp);
        if (err > maxErr) maxErr = err;
      }
    }
  }
  assert.ok(maxErr < 1e-11, `world-shapes SDF max error ${maxErr} exceeds 1e-11`);
}

// 5. fx.js: Fx allocates only 1 dedicated fireLight (0 extra pool lights) to preserve the unified 10-PointLight budget
{
  const sc = new THREE.Scene();
  const fx = new Fx(sc, { horror: true, lights: true, maxLit: 16, maxGlow: 16 });
  let pointLights = 0;
  sc.traverse((o) => { if (/** @type {any} */ (o).isPointLight) pointLights++; });
  assert.equal(fx.lights.length, 0, 'Fx must not add 6 extra per-scene PointLights on top of px.lights');
  assert.equal(pointLights, 1, 'Fx adds exactly 1 dedicated fireLight (+1 world centerpiece + 8 LightRig = 10 unified PointLights)');
  sc.traverse((o) => { const m = /** @type {any} */ (o); if (m.geometry) m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); });
}

console.log('perf optimizations ok');
