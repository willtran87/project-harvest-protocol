// @ts-check
// Every change this game makes to three.js itself, in one place.
//
// PINNED: written against three 0.170.0 (package.json pins the exact version). These patches lean on how that version walks
// the scene graph — Object3D.updateMatrixWorld calls updateMatrix when matrixAutoUpdate is set, then multiplies into
// matrixWorld when matrixWorldNeedsUpdate or `force` is set, and passes `force` down to its children — and on the shader
// chunk layout the normal-output patch in pixel.js splices into (each lit ShaderLib fragment shader ending in one closing
// brace). On any three upgrade: run selfTest() (it runs at boot and reports through core/report.js), then compare screenshots.
//
// 1. Lazy local matrices (below). Stock three recomposes every node's local matrix and re-multiplies its world matrix every
//    frame, moved or not. Most of a level never moves, so a node now recomposes only when its position, rotation or scale
//    actually changed. Re-parenting marks the node, since its world matrix depends on the new parent.
// 2. Held subtrees (below). A far frame whose rig is resting this frame (Mech.update, far level of detail) stamps its root
//    with _hpHold = Object3D._hpFrame; the whole subtree is then passed over, which is most of what such a frame costs.
//    The stamp lapses by itself on the next field pass (game/swarm.js).
// 3. Normal output for the one-pass colour+normal target: ShaderLib fragment shaders and ShaderMaterial.onBeforeCompile are
//    patched in core/pixel.js, next to the shader text they insert (kept there because it shares that file's GLSL strings).
import * as THREE from 'three';

export const THREE_PINNED = '170';

{
  const P = THREE.Object3D.prototype;
  if (!P._hpLazy) {
    P._hpLazy = true;
    const add = P.add;
    P.add = function (o) { if (arguments.length === 1 && o && o.isObject3D) o.matrixWorldNeedsUpdate = true; else for (let i = 0; i < arguments.length; i++) if (arguments[i] && arguments[i].isObject3D) arguments[i].matrixWorldNeedsUpdate = true; return add.apply(this, /** @type {any} */ (arguments)); };
    P.updateMatrix = /** @this {THREE.Object3D} */ function () {
      const p = this.position, q = this.quaternion, s = this.scale; let c = this._hpM;
      if (c === undefined) c = this._hpM = new Float64Array(10);
      else if (c[0] === p.x && c[1] === p.y && c[2] === p.z && c[3] === q.x && c[4] === q.y && c[5] === q.z && c[6] === q.w && c[7] === s.x && c[8] === s.y && c[9] === s.z) return;
      c[0] = p.x; c[1] = p.y; c[2] = p.z; c[3] = q.x; c[4] = q.y; c[5] = q.z; c[6] = q.w; c[7] = s.x; c[8] = s.y; c[9] = s.z;
      this.matrix.compose(p, q, s);
      this.matrixWorldNeedsUpdate = true;
    };
    const umw = P.updateMatrixWorld;
    // `_hpHold !== undefined` matters: before the first battle nothing has set Object3D._hpFrame either, and without this check
    // "undefined === undefined" held every node in the game, so no unforced world update ran at all (found by selfTest below).
    P.updateMatrixWorld = function (force) { if (force !== true && this._hpHold !== undefined && this._hpHold === THREE.Object3D._hpFrame && !this.matrixWorldNeedsUpdate) return; umw.call(this, force); };
  }
}

// Does three still behave the way the patches assume? Returns a list of problems (empty when all is well). Cheap: a few
// throwaway nodes, no renderer. Called once at boot.
export function selfTest() {
  const bad = [];
  try {
    if (String(THREE.REVISION) !== THREE_PINNED) bad.push('three revision is ' + THREE.REVISION + ', patches were written for ' + THREE_PINNED);
    const near = (a, b) => Math.abs(a - b) < 1e-9;
    const wx = (o) => o.matrixWorld.elements[12];
    // a moved child ends up where stock three would put it
    const root = new THREE.Object3D(), mid = new THREE.Object3D(), leaf = new THREE.Object3D();
    root.add(mid); mid.add(leaf);
    root.position.x = 2; mid.position.x = 3; leaf.position.x = 5;
    root.updateMatrixWorld();
    if (!near(wx(leaf), 10)) bad.push('first world update: leaf at ' + wx(leaf) + ', expected 10');
    // moving only the middle node reaches the leaf
    mid.position.x = 4; root.updateMatrixWorld();
    if (!near(wx(leaf), 11)) bad.push('moving a parent did not reach its child: leaf at ' + wx(leaf) + ', expected 11');
    // moving only the root reaches the leaf
    root.position.x = 0; root.updateMatrixWorld();
    if (!near(wx(leaf), 9)) bad.push('moving the root did not reach the leaf: leaf at ' + wx(leaf) + ', expected 9');
    // re-parenting is noticed
    const other = new THREE.Object3D(); other.position.x = 100; other.updateMatrixWorld();
    other.add(leaf); other.updateMatrixWorld();
    if (!near(wx(leaf), 105)) bad.push('re-parenting was not noticed: leaf at ' + wx(leaf) + ', expected 105');
    // rotation and scale changes are noticed (the cache compares all ten numbers)
    const r = new THREE.Object3D(), c = new THREE.Object3D(); r.add(c); c.position.x = 1; r.updateMatrixWorld();
    r.scale.setScalar(3); r.updateMatrixWorld();
    if (!near(wx(c), 3)) bad.push('a scale change was missed: child at ' + wx(c) + ', expected 3');
    r.rotation.y = Math.PI; r.updateMatrixWorld();
    if (!near(wx(c), -3)) bad.push('a rotation change was missed: child at ' + wx(c) + ', expected -3');
    // a held subtree is skipped while held, and catches up afterwards
    const h = new THREE.Object3D(), hc = new THREE.Object3D(); h.add(hc); h.updateMatrixWorld();
    const stamp = (THREE.Object3D._hpFrame = (THREE.Object3D._hpFrame || 0) + 1); h._hpHold = stamp;
    hc.position.x = 7; h.updateMatrixWorld();
    if (!near(wx(hc), 0)) bad.push('a held subtree was walked anyway');
    THREE.Object3D._hpFrame = stamp + 1; h.updateMatrixWorld();
    if (!near(wx(hc), 7)) bad.push('a subtree did not catch up after its hold lapsed: child at ' + wx(hc) + ', expected 7');
    // the normal-output splice landed in the lit shaders (done in pixel.js), and ShaderMaterial chains custom onBeforeCompile
    for (const k of ['lambert', 'toon', 'basic']) if (THREE.ShaderLib[k] && THREE.ShaderLib[k].fragmentShader.indexOf('hpNormalOut') < 0) bad.push('ShaderLib.' + k + ' has no normal output');
    const sm = new THREE.ShaderMaterial({ vertexShader: 'void main(){ gl_Position = vec4(0.0); }', fragmentShader: 'void main(){ gl_FragColor = vec4(1.0); }' });
    sm.onBeforeCompile = (sh) => { sh.fragmentShader = 'uniform float uHpChain;\n' + sh.fragmentShader; };
    const sh = { vertexShader: sm.vertexShader, fragmentShader: sm.fragmentShader, uniforms: {} };
    sm.onBeforeCompile(/** @type {any} */ (sh), /** @type {any} */ (null));
    if (sh.fragmentShader.indexOf('uHpChain') < 0 || sh.fragmentShader.indexOf('hpNormalOut') < 0) bad.push('ShaderMaterial onBeforeCompile chaining failed');
  } catch (err) { bad.push('self-test threw: ' + (err instanceof Error ? err.message : String(err))); }
  return bad;
}
