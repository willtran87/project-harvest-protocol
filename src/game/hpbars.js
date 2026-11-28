// Hull pips over held frames that are being worked on: one instanced strip for the whole field (two draw calls),
// shown for a couple of seconds after a hit and faded out, so a sturdy frame always shows how far along it is.
// Bosses and guards have their own bars; the swarm dies too fast to need one.
import * as THREE from 'three';
import { Theme } from '../core/theme.js';
import { TOUGH } from '../data/tough.js';
import { ccImmune } from './control.js';

const MAX = 40;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Color();

export class HpBars {
  constructor(game) {
    this.g = game;
    const geo = new THREE.PlaneGeometry(1, 1); geo.translate(0.5, 0, 0); // grows from its left edge
    const mk = (order) => { const mat = new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }); const m = new THREE.InstancedMesh(geo, mat, MAX * (order ? 4 : 1)); m.frustumCulled = false; m.renderOrder = 60 + order; m.count = 0; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count * 3), 3); game.scene.add(m); return m; };
    this.back = mk(0); this.fill = mk(1);
  }
  update() {
    const g = this.g, cam = g.px && g.px.camera; if (!cam) return;
    _q.copy(cam.quaternion);
    const war = Theme.idx === 1, cb = typeof document !== 'undefined' && document.body.classList.contains('cb'), marks = TOUGH.marks.length + 1; // four segments, one per damage mark
    let nb = 0, nf = 0;
    for (const e of g.enemies) {
      if (nb >= MAX) break;
      if (!e.alive || !(e.shownT > 0) || e.isBoss || (e.def && (e.def.swarm || e.def.holo || e.def.mini)) || e.untargetable) continue;
      const a = Math.min(1, e.shownT / 0.5), r = e.radius || 1, w = 1.5 + r * 0.9, h = 0.26 * a; // (0.16 was a five-pixel sliver at 720p: lost against a busy floor) fades by thinning: opacity is per material, not per pip
      const hf = Math.max(0, Math.min(1, e.hp / e.maxHp));
      const y = (e.gy || 0) + (e.y || 0) + 2.7 + r * 1.5;
      // start at the bar's left end: step back half its width along the camera's right axis
      _p.set(-w / 2, 0, 0).applyQuaternion(_q); _p.x += e.x; _p.y += y; _p.z += e.z;
      _s.set(w + 0.1, h + 0.1, 1); _m.compose(_p.clone().add(new THREE.Vector3(-0.05, 0, 0).applyQuaternion(_q)), _q, _s);
      this.back.setMatrixAt(nb, _m); this.back.setColorAt(nb, _c.setHex(ccImmune(e) ? (war ? 0x6a86a0 : 0x8a7aa8) : war ? 0x343a44 : 0x3a2420)); nb++; // (a cooler backing while an elite shrugs off stuns: control.js) (slate, not black, in the war layer: a black backing vanished into the floor)
      const seg = w / marks, gap = 0.05, reel = e.reelT > (g.time || 0);
      for (let i = 0; i < marks; i++) {
        const k = Math.max(0, Math.min(1, hf * marks - i)); if (k <= 0) continue;
        const o = new THREE.Vector3(i * seg + gap / 2, 0, 0).applyQuaternion(_q);
        _s.set((seg - gap) * k, h, 1); _m.compose(new THREE.Vector3(_p.x + o.x, _p.y + o.y, _p.z + o.z), _q, _s);
        this.fill.setMatrixAt(nf, _m);
        // the segment being eaten is hot; the rest are the layer's hostile colour; a reeling frame flashes white
        const hot = k < 1;
        _c.setHex(reel ? 0xffffff : cb ? (hot ? 0xfff2a0 : 0xffd21a) : war ? (hot ? 0xffb050 : 0xff5a4a) : (hot ? 0xffd84a : 0xff5a84)); // (colour-blind palette: yellow on the dark backing, never red)
        this.fill.setColorAt(nf, _c); nf++;
      }
    }
    this.back.count = nb; this.fill.count = nf;
    this.back.material.opacity = 0.85; // a solid dark backing: the empty part of the bar has to read as empty, on pale floors too
    if (nb) { this.back.instanceMatrix.needsUpdate = true; this.back.instanceColor.needsUpdate = true; }
    if (nf) { this.fill.instanceMatrix.needsUpdate = true; this.fill.instanceColor.needsUpdate = true; }
  }
  dispose() { for (const m of [this.back, this.fill]) { if (m.parent) m.parent.remove(m); m.material.dispose(); m.dispose(); } this.back.geometry.dispose(); }
}
