// @ts-check
// Market softness for a body: every surface is pushed out along a smoothed normal, so volumes get fuller, the gaps
// between the pieces of a body close up, and hard edges shade as soft ones. Run on a freshly built body group, before it is
// measured, so sockets and everything fitted to the body follow the fuller shape.
import * as THREE from 'three';

const _m = new THREE.Matrix4(), _inv = new THREE.Matrix4();

export function puffBody(group, t = 0.07, blend = 0.6) {
  group.updateMatrixWorld(true);
  _inv.copy(group.matrixWorld).invert();
  const done = new Set();
  group.traverse((o) => {
    if (!o.isMesh || !o.geometry || done.has(o.geometry) || o.isInstancedMesh || o.isSkinnedMesh) return;
    const g = o.geometry, pos = g.attributes.position, nor = g.attributes.normal;
    if (!pos || !nor || g.userData.puffed) return;
    done.add(g); g.userData.puffed = true;
    _m.multiplyMatrices(_inv, o.matrixWorld);
    const sc = Math.cbrt(Math.abs(_m.determinant())) || 1, d = t / sc;
    const P = pos.array, N = nor.array, n = pos.count, hv = o.userData.hullVerts || n, acc = new Map(), keys = new Array(n);
    for (let i = 0; i < n; i++) {
      const k = Math.round(P[i * 3] * 500) + '|' + Math.round(P[i * 3 + 1] * 500) + '|' + Math.round(P[i * 3 + 2] * 500);
      keys[i] = k; let a = acc.get(k); if (!a) acc.set(k, (a = [0, 0, 0]));
      a[0] += N[i * 3]; a[1] += N[i * 3 + 1]; a[2] += N[i * 3 + 2];
    }
    for (const a of acc.values()) { const l = Math.hypot(a[0], a[1], a[2]); if (l > 0.2) { a[0] /= l; a[1] /= l; a[2] /= l; a[3] = 1; } else a[3] = 0; }
    for (let i = 0; i < n; i++) {
      const a = acc.get(keys[i]), j = i * 3, di = i < hv ? d : d * 0.42;
      let ax = N[j], ay = N[j + 1], az = N[j + 2];
      if (a[3]) { ax = a[0]; ay = a[1]; az = a[2]; }
      P[j] += ax * di; P[j + 1] += ay * di; P[j + 2] += az * di;
      if (a[3]) {
        let x = N[j] + (ax - N[j]) * blend, y = N[j + 1] + (ay - N[j + 1]) * blend, z = N[j + 2] + (az - N[j + 2]) * blend;
        const l = Math.hypot(x, y, z) || 1; N[j] = x / l; N[j + 1] = y / l; N[j + 2] = z / l;
      }
    }
    pos.needsUpdate = true; nor.needsUpdate = true;
    g.computeBoundingBox(); g.computeBoundingSphere();
  });
}
