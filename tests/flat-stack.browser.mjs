// @ts-check
// Floors must not flash. Two flat surfaces lying within a hair of each other over the same ground depth-fight: as the camera
// slides, the winner changes from pixel to pixel and tiles seem to pulse or flash another colour. src/game/overlaybias.js
// separates them at load. This test loads missions and measures the ground area where a solid flat top lies within EPS of
// another flat top (see-through layers that do not write depth never fight each other and are not counted; moving foot
// shadows are left out). It fails if any mission has more than LIMIT square metres of such ground.
//   npm run build && node tests/flat-stack.browser.mjs [--dir=dist] [--missions=m1,m6] [--limit=300]
import { open, serve } from './lib/headless.mjs';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const EPS = 0.001, LIMIT = +arg('limit', 300), MISSIONS = arg('missions', 'm1,m6').split(',');
const site = await serve(arg('dir', 'dist'));
const { page, errors, close } = await open(site.url + '?save=flatstack');
let failed = 0;
for (const th of ['cozy', 'horror']) for (const id of MISSIONS) {
  const r = await page.evaluate(async ([th, id, EPS]) => {
    const wait = (ms) => new Promise((res) => setTimeout(res, ms));
    __hp.theme(th); __hp.start(id); for (let k = 0; k < 600 && !(__hp.app.battle && __hp.app.battle.state === 'play'); k++) await wait(100);
    await wait(1500);
    const b = __hp.app.battle; b.scene.updateMatrixWorld(true);
    const label = (o, m) => { let n = o.name || ''; let p = o.parent; for (let i = 0; i < 3 && p && !n; i++) { n = p.name || ''; p = p.parent; } return (m.transparent && !m.depthWrite ? 'T' : 'O') + ':' + m.type.replace('Mesh', '').replace('Material', '') + (m.color ? ':#' + m.color.getHexString() : '') + (n ? ':' + n : '') + (o.isInstancedMesh ? ':inst' : ''); };
    const cells = new Map(); let nid = 0; const meta = [];
    const M = new (b.scene.matrixWorld.constructor)(), IM = new (b.scene.matrixWorld.constructor)();
    const visible = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return o.layers.mask !== 0; };
    b.scene.traverse((o) => {
      if (!o.isMesh || o.isSkinnedMesh || !o.geometry || !o.geometry.attributes.position || !visible(o)) return;
      if (/footBlob/.test(o.name || '')) return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!m || m.visible === false || (m.transparent && m.opacity < 0.02)) return;
      const g = o.geometry, pos = g.attributes.position, idx = g.index, tri = idx ? idx.count / 3 : pos.count / 3; if (tri > 200000) return;
      const mid = nid++; meta[mid] = label(o, m);
      for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
        if (o.isInstancedMesh) { o.getMatrixAt(k, IM); M.multiplyMatrices(o.matrixWorld, IM); } else M.copy(o.matrixWorld);
        const e = M.elements;
        const P = (i) => { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i); return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]; };
        for (let t = 0; t < tri; t++) {
          const a = P(idx ? idx.getX(t * 3) : t * 3), c = P(idx ? idx.getX(t * 3 + 1) : t * 3 + 1), d = P(idx ? idx.getX(t * 3 + 2) : t * 3 + 2);
          if (Math.abs(a[1] - c[1]) > 1e-4 || Math.abs(a[1] - d[1]) > 1e-4 || a[1] < -0.2 || a[1] > 12) continue;
          const cr = (c[2] - a[2]) * (d[0] - a[0]) - (c[0] - a[0]) * (d[2] - a[2]); if ((m.side !== 0 ? Math.abs(cr) : cr) < 1e-6) continue;
          const y = (a[1] + c[1] + d[1]) / 3;
          const x0 = Math.min(a[0], c[0], d[0]), x1 = Math.max(a[0], c[0], d[0]), z0 = Math.min(a[2], c[2], d[2]), z1 = Math.max(a[2], c[2], d[2]);
          for (let gx = Math.floor(x0 * 2); gx <= Math.floor(x1 * 2); gx++) for (let gz = Math.floor(z0 * 2); gz <= Math.floor(z1 * 2); gz++) {
            const px = (gx + 0.5) / 2, pz = (gz + 0.5) / 2;
            const s1 = (c[0] - a[0]) * (pz - a[2]) - (c[2] - a[2]) * (px - a[0]), s2 = (d[0] - c[0]) * (pz - c[2]) - (d[2] - c[2]) * (px - c[0]), s3 = (a[0] - d[0]) * (pz - d[2]) - (a[2] - d[2]) * (px - d[0]);
            if (!((s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0))) continue;
            const key = gx * 100000 + gz; let L = cells.get(key); if (!L) cells.set(key, (L = [])); if (L.length < 40) L.push(mid, y);
          }
        }
      }
    });
    const pairs = {};
    for (const L of cells.values()) for (let i = 0; i < L.length; i += 2) for (let j = i + 2; j < L.length; j += 2) {
      if (L[i] === L[j] || (meta[L[i]][0] === 'T' && meta[L[j]][0] === 'T')) continue;
      if (Math.abs(L[i + 1] - L[j + 1]) >= EPS) continue;
      const k = meta[L[i]] + ' @' + L[i + 1].toFixed(4) + ' <> ' + meta[L[j]] + ' @' + L[j + 1].toFixed(4);
      pairs[k] = (pairs[k] || 0) + 0.25;
    }
    const total = Object.values(pairs).reduce((s, v) => s + v, 0);
    return { total, worst: Object.entries(pairs).sort((p, q) => q[1] - p[1]).slice(0, 3).map(([k, v]) => v.toFixed(0) + ' m2 ' + k), sep: window.__hpSep || null };
  }, [th, id, EPS]);
  const ok = r.total <= LIMIT;
  if (!ok) failed++;
  console.log(`${ok ? 'ok    ' : 'FAIL  '}${th} ${id}: ${r.total.toFixed(0)} m2 of close-stacked flat tops (limit ${LIMIT}); separation ${JSON.stringify(r.sep)}`);
  if (!ok) for (const w of r.worst) console.log('        ' + w);
}
if (errors.length) { console.log('page errors: ' + errors.slice(0, 3).join(' | ')); failed++; }
await close(); await site.close();
if (failed) { console.log('flat stack check failed'); process.exit(1); }
console.log('flat stack check ok');
