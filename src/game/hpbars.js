// @ts-check
// Hull pips over held frames that are being worked on: one instanced strip for the whole field (two draw calls),
// shown for a couple of seconds after a hit and faded out, so a sturdy frame always shows how far along it is.
// Bosses and guards have their own bars; the swarm dies too fast to need one.
import * as THREE from 'three';
import { Theme } from '../core/theme.js';
import { TOUGH } from '../data/tough.js';
import { ccImmune } from './control.js';
import { BLOB_GEO, BLOB_MAT } from '../mech/mech.js';

const MAX = 40, MAX_BLOBS = 256;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _u = new THREE.Vector3(), _v = new THREE.Vector3(), _c = new THREE.Color();
const upRange = (attr, cnt) => { attr.clearUpdateRanges(); attr.addUpdateRange(0, cnt); attr.needsUpdate = true; };

export class HpBars {
  constructor(game) {
    this.g = game;
    const geo = new THREE.PlaneGeometry(1, 1); geo.translate(0.5, 0, 0); // grows from its left edge
    const mk = (order) => { const mat = new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }); const m = new THREE.InstancedMesh(geo, mat, MAX * (order ? 5 : 2)); m.frustumCulled = false; m.renderOrder = 60 + order; m.count = 0; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count * 3), 3); game.scene.add(m); return m; };
    this.back = mk(0); this.fill = mk(1);
    const bm = new THREE.InstancedMesh(BLOB_GEO, BLOB_MAT.clone(), MAX_BLOBS);
    bm.layers.set(1); bm.frustumCulled = false; bm.count = 0; bm.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    game.scene.add(bm); this.blobs = bm;
  }
  _pushBlobs(m, n) {
    if (!m || !m.root || n >= MAX_BLOBS) return n;
    if (!m._batchedBlobs) {
      m._batchedBlobs = true;
      if (m.blob) m.blob.layers.mask = 0;
      if (m.footBlobs) for (let i = 0; i < m.footBlobs.length; i++) { const f = m.footBlobs[i]; f.layers.mask = 0; f.onBeforeRender = THREE.Object3D.prototype.onBeforeRender; }
    }
    if (!m.root.visible || m.off) return n;
    const rp = m.root.position, sc = m.scale || 1;
    if (m.blob && m.blob.visible && n < MAX_BLOBS) {
      const bs = m.blob.scale.x * sc;
      _m.makeScale(bs, 1, bs).setPosition(rp.x, rp.y + m.blob.position.y * sc, rp.z);
      this.blobs.setMatrixAt(n++, _m);
    }
    if (!m.lod && m.footBlobs && m.footBlobs.length && n < MAX_BLOBS) {
      if (m.legs && m.legs.group && m.root.parent === this.g.scene) {
        m.root.updateMatrix();
        m.root.matrixWorld.copy(m.root.matrix);
        m.legs.group.updateMatrixWorld(true);
      } else {
        m.root.updateMatrixWorld();
      }
      const gy = m._gy !== undefined ? m._gy : rp.y;
      for (let i = 0; i < m.footBlobs.length && n < MAX_BLOBS; i++) {
        const f = m.footBlobs[i]; if (!f.visible) continue;
        const leg = f.userData.leg; if (!leg || !leg.foot) continue;
        leg.foot.getWorldPosition(_v);
        const up = Math.max(0, _v.y - gy - (leg.homeV ? leg.homeV.y : 0.2) * sc - 0.02);
        const s = (f.userData.size || 0.45) * sc * Math.max(0.35, 1 - up * 1.3);
        _m.makeScale(s, 1, s).setPosition(_v.x, gy + 0.05, _v.z);
        this.blobs.setMatrixAt(n++, _m);
      }
    }
    return n;
  }
  update() {
    const g = this.g, cam = g.px && g.px.camera; if (!cam) return;
    _q.copy(cam.quaternion);
    const war = Theme.idx === 1, cb = typeof document !== 'undefined' && document.body.classList.contains('cb'), marks = TOUGH.marks.length + 1; // four segments, one per damage mark
    let nb = 0, nf = 0;
    const amb = g.vehMissions && g.vehMissions.amb && !g.vehMissions.ambDone ? g.vehMissions.amb.cars : null;
    for (let li = 0; li < (amb ? 2 : 1); li++) for (const e of (li ? amb : g.enemies)) {
      if (nb >= MAX * 2 - 1 || nf >= MAX * 5 - 5) break;
      if (!e.alive || !(e.shownT > 0) || e.isBoss || (e.def && (e.def.swarm || e.def.holo || e.def.mini)) || e.untargetable) continue;
      const a = Math.min(1, e.shownT / 0.5), r = e.radius || 1, w = 1.5 + r * 0.9, h = 0.26 * a; // (0.16 was a five-pixel sliver at 720p: lost against a busy floor) fades by thinning: opacity is per material, not per pip
      const hf = Math.max(0, Math.min(1, e.hp / e.maxHp));
      const y = (e.gy || 0) + (e.y || 0) + 2.7 + r * 1.5;
      // start at the bar's left end: step back half its width along the camera's right axis
      _p.set(-w / 2, 0, 0).applyQuaternion(_q); _p.x += e.x; _p.y += y; _p.z += e.z;
      _u.set(-0.05, 0, 0).applyQuaternion(_q).add(_p);
      _s.set(w + 0.1, h + 0.1, 1); _m.compose(_u, _q, _s);
      this.back.setMatrixAt(nb, _m); this.back.setColorAt(nb, _c.setHex(ccImmune(e) ? (war ? 0x6a86a0 : 0x8a7aa8) : war ? 0x343a44 : 0x3a2420)); nb++; // (a cooler backing while an elite shrugs off stuns: control.js) (slate, not black, in the war layer: a black backing vanished into the floor)
      const seg = w / marks, gap = 0.05, reel = e.reelT > (g.time || 0);
      for (let i = 0; i < marks; i++) {
        const k = Math.max(0, Math.min(1, hf * marks - i)); if (k <= 0) continue;
        _u.set(i * seg + gap / 2, 0, 0).applyQuaternion(_q);
        _v.set(_p.x + _u.x, _p.y + _u.y, _p.z + _u.z);
        _s.set((seg - gap) * k, h, 1); _m.compose(_v, _q, _s);
        this.fill.setMatrixAt(nf, _m);
        // the segment being eaten is hot; the rest are the layer's hostile colour; a reeling frame flashes white
        const hot = k < 1;
        _c.setHex(reel ? 0xffffff : cb ? (hot ? 0xfff2a0 : 0xffd21a) : war ? (hot ? 0xffb050 : 0xff5a4a) : (hot ? 0xffd84a : 0xff5a84)); // (colour-blind palette: yellow on the dark backing, never red)
        this.fill.setColorAt(nf, _c); nf++;
      }
      // guard meter (armour.js): its own thin strip above the pips, a cool colour neither layer uses for hull. Empty and
      // blinking while it is broken (the window to hit it), filling again when the frame has been left alone.
      const gd = e.gd;
      if (gd && nb < MAX * 2) {
        const now = g.time || 0, open = gd.openUntil > now, gh = 0.15 * a, gs = Math.max(0, Math.min(1, gd.v / gd.max));
        _u.set(-0.05, h / 2 + 0.1 + gh / 2, 0).applyQuaternion(_q); _u.x += _p.x; _u.y += _p.y; _u.z += _p.z;
        _s.set(w + 0.1, gh + 0.08, 1); _m.compose(_u, _q, _s);
        this.back.setMatrixAt(nb, _m); this.back.setColorAt(nb, _c.setHex(open && Math.sin(now * 22) > 0 ? 0xffffff : war ? 0x1c2c3c : 0x2c4a52)); nb++;
        if (gs > 0) {
          _u.set(0, h / 2 + 0.1 + gh / 2, 0).applyQuaternion(_q); _u.x += _p.x; _u.y += _p.y; _u.z += _p.z;
          _s.set(w * gs, gh, 1); _m.compose(_u, _q, _s);
          this.fill.setMatrixAt(nf, _m); this.fill.setColorAt(nf, _c.setHex(gd.fill ? 0xffffff : cb ? 0x9ad8ff : war ? 0xa8dcff : 0x6ae0e8)); nf++;
        }
      }
    }
    this.back.count = nb; this.fill.count = nf;
    this.back.material.opacity = 0.85; // a solid dark backing: the empty part of the bar has to read as empty, on pale floors too
    if (nb) { upRange(this.back.instanceMatrix, nb * 16); if (this.back.instanceColor) upRange(this.back.instanceColor, nb * 3); }
    if (nf) { upRange(this.fill.instanceMatrix, nf * 16); if (this.fill.instanceColor) upRange(this.fill.instanceColor, nf * 3); }
    let nbl = 0;
    if (g.player && g.player.mech) nbl = this._pushBlobs(g.player.mech, nbl);
    if (g.allies && g.allies.list) for (let i = 0; i < g.allies.list.length; i++) { const a = g.allies.list[i]; if (a && a.alive && a.mech) nbl = this._pushBlobs(a.mech, nbl); }
    for (let i = 0; i < g.enemies.length && nbl < MAX_BLOBS; i++) { const e = g.enemies[i]; if (e && e.alive && e.mech) nbl = this._pushBlobs(e.mech, nbl); }
    this.blobs.count = nbl;
    if (nbl) upRange(this.blobs.instanceMatrix, nbl * 16);
  }
  dispose() {
    for (const m of [this.back, this.fill]) { if (m.parent) m.parent.remove(m); m.material.dispose(); m.dispose(); }
    this.back.geometry.dispose();
    if (this.blobs) { if (this.blobs.parent) this.blobs.parent.remove(this.blobs); this.blobs.material.dispose(); this.blobs.dispose(); }
  }
}
