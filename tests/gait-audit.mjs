// @ts-check
// Headless gait audit: every leg set is built as a full frame in both layers and driven through
// walk, turn on the spot, dash and stop. Measures planted-foot slide (world speed of a foot that is down),
// planted-foot spin, step rate, the muzzle's sideways distance from the aim line, and any NaN.
// Run: node tests/gait-audit.mjs   (exit code 1 when a limit is broken)
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
const here = path.dirname(fileURLToPath(import.meta.url));
const src = pathToFileURL(path.join(here, '..', 'src')).href + '/';
const ctx = new Proxy({}, { get: (t, k) => (k === 'getImageData' || k === 'createImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray((w || 1) * (h || 1) * 4) }) : typeof k === 'string' && /^(create|measure)/.test(k) ? () => new Proxy({}, { get: () => () => {} }) : typeof k === 'string' ? () => {} : undefined), set: () => true });
/** @type {any} */ (globalThis).document = { createElement: () => ({ width: 32, height: 32, getContext: () => ctx, style: {} }) }; /** @type {any} */ (globalThis).window = globalThis;
const THREE = await import(pathToFileURL(path.join(here, '..', 'node_modules', 'three', 'build', 'three.module.js')).href);
const { Theme } = await import(src + 'core/theme.js');
const { Mech } = await import(src + 'mech/mech.js');
const { PART_LIST, DEFAULT_LOADOUT } = await import(src + 'mech/parts.js');

const DT = 1 / 60, v = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
const LIMIT = { slide: 0.6, spin: 0.6, muzzle: 1.95 }; // units/s, rad/s, units
const legsParts = PART_LIST.filter((p) => p.kind === 'legs');
const rows = [], bad = [];
const finite = (m) => { let ok = true; m.root.traverse((o) => { if (!ok) return; const p = o.position, r = o.quaternion, s = o.scale; for (const x of [p.x, p.y, p.z, r.x, r.y, r.z, r.w, s.x, s.y, s.z]) if (!Number.isFinite(x)) ok = false; }); return ok; };

// scenario: (frame) -> { vx, vz, turn (rad/s of heading and aim), skate, gy? }
const SCN = {
  walk: (f) => ({ vx: Math.sin(f / 60) * 2, vz: 6, turn: 0.3, skate: false, gy: 0 }),
  bridge: (f) => ({ vx: 0, vz: 6.5, turn: 0.15, skate: false, gy: f < 45 ? (f / 45) * 4.2 : 4.2 - Math.max(0, (f - 135) / 45) * 2.7 }),
  turn: () => ({ vx: 0, vz: 0, turn: 2.2, skate: false, gy: 0 }),
  dash: (f) => ({ vx: 0, vz: f > 20 && f < 90 ? 18 : 6, turn: 0.4, skate: f > 20 && f < 90, gy: 0 }),
  stop: (f) => ({ vx: 0, vz: f < 70 ? 7 : 0, turn: 0, skate: false, gy: 0 }),
};

for (const idx of [0, 1]) {
  Theme.idx = idx;
  for (const part of legsParts) {
    for (const enemy of [false, true]) {
      const r = { layer: idx ? 'war' : 'market', legs: part.id, enemy, kind: '?', slide: 0, slideMean: 0, spin: 0, steps: 0, bridgeSteps: 0, muzzle: 0, nan: 0 };
      let m;
      try { m = new Mech({ ...DEFAULT_LOADOUT, legs: part.id }, {}, enemy ? { scale: 0.9, pal: {} } : {}); } catch (err) { bad.push(part.id + ' build: ' + (err instanceof Error ? err.message : String(err))); continue; }
      r.kind = m.legs.kind + (m.walker ? m.walker.legs.length : '');
      let slideSum = 0, slideN = 0;
      for (const name of Object.keys(SCN)) {
        m.place(0, 0, 0);
        let x = 0, z = 0, hd = 0; const prev = [], wasDown = [];
        m.onStep = () => { r.steps++; if (name === 'bridge') r.bridgeSteps++; };
        for (let f = 0; f < 180; f++) {
          const s = SCN[name](f), gy = s.gy || 0;
          hd += s.turn * DT;
          const sh = Math.sin(hd), ch = Math.cos(hd), wx = s.vz * sh + s.vx * ch, wz = s.vz * ch - s.vx * sh;
          x += wx * DT; z += wz * DT;
          if (f % 9 === 0) m.kick(f % 18 ? 1 : -1, 0.5);
          try { m.update(DT, { x, z, y: gy, gy, heading: hd, aim: hd, vx: wx, vz: wz, skate: s.skate, aimDist: 14, alert: true }); } catch (err) { bad.push(part.id + ' ' + name + ' f' + f + ': ' + (err instanceof Error ? err.message : String(err))); break; }
          if (f % 20 === 0 && !finite(m)) r.nan++;
          // planted feet: a foot that is down this frame and was down last frame must not have moved
          if (m.walker && f > 4) m.walker.legs.forEach((leg, i) => {
            const down = !leg.stepping && !s.skate;
            leg.foot.getWorldPosition(v); leg.foot.getWorldQuaternion(q); e.setFromQuaternion(q, 'YXZ');
            if (down && wasDown[i] && prev[i]) {
              const sp = Math.hypot(v.x - prev[i].x, v.z - prev[i].z) / DT; let dy = e.y - prev[i].yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
              r.slide = Math.max(r.slide, sp); slideSum += sp; slideN++; r.spin = Math.max(r.spin, Math.abs(dy) / DT);
            }
            prev[i] = { x: v.x, z: v.z, yaw: e.y }; wasDown[i] = down;
          });
          // muzzle: sideways distance from the line through the frame along its aim
          for (const side of [1, -1]) { m.muzzle(side, v); const ox = v.x - x, oz = v.z - z; r.muzzle = Math.max(r.muzzle, Math.abs(ox * ch - oz * sh)); }
        }
      }
      r.slideMean = slideN ? slideSum / slideN : 0;
      // running gear that is not walking legs has its own "feet must not slide": a wheel or hoop must turn exactly as far as it
      // travels (rolling contact), and a flyer must leave the floor when it moves and set down on its skids when told to.
      if (!m.walker && !enemy) {
        const L = m.legs, roll = L.kind === 'ring' ? L.ring.spin : L.kind === 'wheel' ? L.wheel.nodes[0] : null, rr = L.kind === 'ring' ? L.ring.r : L.kind === 'wheel' ? L.wheel.r : 0;
        m.place(0, 0, 0); let z = 0; const a0 = roll ? roll.rotation.x : 0;
        for (let f = 0; f < 150; f++) { z += 8 * DT; m.update(DT, { x: 0, z, y: 0, heading: 0, aim: 0, vx: 0, vz: 8, skate: false, aimDist: 14, alert: true, air: 1 }); }
        if (roll) { const slip = Math.abs((roll.rotation.x - a0) * rr - z) / z; r.slip = slip; if (slip > 0.03) bad.push(`${part.id} ${r.layer}: wheel slips ${(slip * 100).toFixed(1)}% against the floor`); }
        if (L.kind === 'flyer') {
          const up = L.fly.lift; if (up < L.fly.up * 0.9) bad.push(`${part.id} ${r.layer}: flyer only lifts ${up.toFixed(2)} of ${L.fly.up}`);
          for (let f = 0; f < 240; f++) m.update(DT, { x: 0, z, y: 0, heading: 0, aim: 0, vx: 0, vz: 0, skate: false, aimDist: 14, alert: false, air: 0 });
          const b3 = new THREE.Box3().setFromObject(L.group); if (L.fly.lift > 0.06 || Math.abs(b3.min.y) > 0.16) bad.push(`${part.id} ${r.layer}: flyer does not set down (lift ${L.fly.lift.toFixed(2)}, skids at ${b3.min.y.toFixed(2)})`);
        }
        if (L.kind === 'slither') { let far = 0; for (const sg of L.slither.segs) far = Math.max(far, Math.abs(sg.position.x), Math.abs(sg.position.y)); if (far > 2.2) bad.push(`${part.id} ${r.layer}: a coil segment strays ${far.toFixed(2)} from the line`); }
        if (!finite(m)) r.nan++;
      }
      rows.push(r);
      if (r.nan) bad.push(part.id + ' NaN in ' + r.layer);
      if (m.walker && r.bridgeSteps < 4) bad.push(`${part.id} ${r.layer}${enemy ? ' hostile' : ''}: did not walk on bridge (${r.bridgeSteps} steps)`);
      if (r.slide > LIMIT.slide) bad.push(`${part.id} ${r.layer}${enemy ? ' hostile' : ''}: planted foot slides ${r.slide.toFixed(2)} u/s`);
      if (r.spin > LIMIT.spin) bad.push(`${part.id} ${r.layer}${enemy ? ' hostile' : ''}: planted foot spins ${r.spin.toFixed(2)} rad/s`);
      if (r.muzzle > LIMIT.muzzle) bad.push(`${part.id} ${r.layer}: muzzle ${r.muzzle.toFixed(2)} off the aim line`);
      m.dispose();
    }
  }
}
const W = rows.filter((r) => r.kind.startsWith('walker'));
const mx = (a, k) => a.reduce((s, r) => Math.max(s, r[k]), 0), mean = (a, k) => (a.length ? a.reduce((s, r) => s + r[k], 0) / a.length : 0);
if (process.argv.includes('--table')) for (const r of rows.filter((r) => !r.enemy)) console.log(`${r.layer.padEnd(6)} ${r.legs.padEnd(16)} ${r.kind.padEnd(8)} slide ${r.slide.toFixed(2)} mean ${r.slideMean.toFixed(3)} spin ${r.spin.toFixed(2)} steps ${String(r.steps).padStart(3)} muzzle ${r.muzzle.toFixed(2)}`);
console.log(`frames ${rows.length} (walkers ${W.length}) | planted-foot slide max ${mx(W, 'slide').toFixed(3)} u/s, mean ${mean(W, 'slideMean').toFixed(4)} | planted-foot spin max ${mx(W, 'spin').toFixed(3)} rad/s | steps per walker ${mean(W, 'steps').toFixed(1)} | muzzle offset max ${mx(rows, 'muzzle').toFixed(2)} | NaN ${rows.reduce((s, r) => s + r.nan, 0)}`);
if (bad.length) { console.log(bad.slice(0, 30).join('\n')); console.log(bad.length + ' gait audit failures'); process.exit(1); }
console.log('gait audit passed');
