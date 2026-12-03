// @ts-check
// Water that sits below the land. The surface shader shows depth (pale shallows with the bed showing, darkening outward), a wet
// shadow line under the banks, foam, drifting reflections, rain rings, sparkle in the market and oil lit from below in the war
// layer. waterLife adds what floats on it, spray when something lands in it, wreckage after a fight, and stand-in boats on the
// boat lanes (world.boatLanes); the vehicle work replaces those.
import * as THREE from 'three';
import { Builder } from '../gfx/build.js';

export const WATER_LEVEL = -1.8;

export const WATER_FS = /* glsl */`
uniform float time; uniform vec3 c1; uniform vec3 c2; uniform vec3 c3; varying vec3 vW;
uniform sampler2D uMask; uniform float uExt; uniform float uNight; uniform float uWar; uniform vec4 uRip[8]; uniform vec4 uLit[4]; uniform vec3 uLitC[4];
uniform float uRain; uniform vec3 uBed; uniform vec3 uGlow;
float hh(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  vec2 p = floor(vW.xz * 6.0) / 6.0;
  float n = sin(p.x * 0.9 + time * 0.8 + sin(p.y * 0.7 + time * 0.5) * 1.5) * sin(p.y * 1.3 - time * 0.6 + sin(p.x * 0.5) * 1.2);
  float s = sin(p.x * 3.1 + p.y * 2.3 + time * 2.0) * sin(p.x * 1.7 - p.y * 2.9 - time * 1.3);
  vec3 col = n > 0.1 ? c2 : c1;
  float sw = sin(p.x * 0.22 + p.y * 0.31 + time * 0.5) * sin(p.x * 0.13 - p.y * 0.17 - time * 0.3);
  if (sw > 0.55) col = mix(col, c2, 0.45); else if (sw < -0.6) col = mix(col, c1 * 0.82, 0.6);
  // how far from the bank: the bed shows through the shallows and the water darkens as it deepens
  vec2 uv = p / (2.0 * uExt) + 0.5; float d = 8.0;
  if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) d = texture2D(uMask, uv).r * 8.0;
  float shal = 1.0 - smoothstep(0.4, 3.4, d);
  col = mix(col, uBed, floor(shal * 4.0 + 0.5) / 4.0 * 0.6);
  if (d < 2.6 && hh(floor(p * 2.5)) > 0.86) col = mix(col, uBed * 0.62, 0.55 * shal);
  col *= mix(1.0, 0.72, floor(smoothstep(2.5, 7.8, d) * 3.0 + 0.5) / 3.0);
  if (uWar > 0.5) col *= 0.46; // the war layer's water is dark: what light there is comes from underneath
  if (n > 0.8 || s > 0.93) col = mix(col, c3, uWar > 0.5 ? 0.11 : 0.85);
  // fish, as passing shadows out in the deeper water
  if (d > 2.2) {
    vec2 g = floor(p / 15.0); float hc = hh(g);
    if (hc > 0.62) {
      float a = time * 0.37 + hc * 6.0, ca = cos(a), sa = sin(a);
      vec2 q = p - ((g + 0.5) * 15.0 + 4.5 * vec2(sa, cos(time * 0.31 + hc * 9.0)));
      if (dot(q, q) < 0.3844) {
        vec2 qr = vec2(q.x * ca - q.y * sa, q.x * sa + q.y * ca) * vec2(1.0, 2.6);
        if (dot(qr, qr) < 0.3844) col *= 0.74;
      }
    }
  }
  // the bank: a wet shadow at its foot, then foam rolling in
  if (d < 0.5) col *= 0.6;
  else if (d < 3.0) {
    bool foam = d < 0.95 || sin(d * 2.4 + time * 1.5 + sin(p.x * 0.7 + p.y * 0.5) * 1.3) > 0.76 + d * 0.06;
    if (foam) col = uWar > 0.5 ? mix(col, mix(c3, vec3(dot(c3, vec3(0.333))), 0.6) * 0.42, d < 0.95 ? 0.55 : 0.32) : mix(c3, vec3(1.0), 0.5); // war: a sickly dim scum line, not neon
  }
  // lights from the shore, drawn out into wavering streaks
  if (d > 0.9 && d < 6.0) { float col2 = hh(vec2(floor((p.x + p.y) * 1.2), 3.0));
    if (col2 > 0.8 && sin(time * 2.2 + (p.x - p.y) * 2.4 + col2 * 20.0) > 0.15) col += uGlow * (1.0 - d / 6.0) * (0.25 + 0.75 * max(uNight, uWar)) * 0.5; }
  // rain rings
  if (uRain > 0.05) { vec2 g = floor(p * 0.55); float hr = hh(g + 9.0);
    if (hr < uRain * 0.8) { float ph = fract(time * (0.9 + hr * 0.6) + hr * 7.0); vec2 c = (g + vec2(hh(g), hh(g + 3.0))) / 0.55;
      if (abs(distance(p, c) - ph * 0.8) < 0.09) col = mix(col, c3, (1.0 - ph) * 0.8); } }
  // rings from shots, feet and rising fish
  for (int i = 0; i < 8; i++) { vec4 r = uRip[i]; if (r.w > 0.0) { vec2 dr = p - r.xy; float rm = r.z + 0.16 + 0.06 * r.w, q2 = dot(dr, dr); if (q2 < rm * rm) { float q = sqrt(q2); if (abs(q - r.z) < 0.16 + 0.06 * r.w) col = mix(col, c3, clamp(r.w * 1.4, 0.0, 1.0) * (uWar > 0.5 ? 0.5 : 1.0)); else if (q < r.z && r.z < 0.9) col = mix(col, c3, r.w * 0.6 * (uWar > 0.5 ? 0.5 : 1.0)); } } }
  // flashes from the fight, broken up on the chop
  for (int i = 0; i < 4; i++) { vec4 L = uLit[i]; if (L.w <= 0.0) break; vec2 dl = p - L.xy; float lr = L.z * 1.6, q2 = dot(dl, dl); if (q2 < lr * lr) { float g = L.w * (1.0 - smoothstep(0.0, lr, sqrt(q2))); float st = step(0.45, fract(sin(dot(floor(p * 3.0), vec2(12.9898, 78.233)) + floor(time * 7.0)) * 43758.5453)); col += uLitC[i] * g * (0.3 + 0.7 * st); } }
  float h = hh(floor(vW.xz * 2.0));
  if (uWar > 0.5) {
    // oil on the surface, and something glowing underneath it
    float o = sin(p.x * 0.55 + sin(p.y * 0.4 + time * 0.2) * 2.2 + time * 0.13) * sin(p.y * 0.47 - time * 0.11);
    if (o > 0.62) col += 0.07 * vec3(0.6 + 0.4 * sin(o * 40.0), 0.6 + 0.4 * sin(o * 40.0 + 2.1), 0.6 + 0.4 * sin(o * 40.0 + 4.2));
    vec2 g = floor(p / 11.0); float hg = hh(g + 21.0); if (hg > 0.7) { vec2 dg = p - (g + 0.5) * 11.0; float q2 = dot(dg, dg); if (q2 < 17.64) col += c3 * 0.14 * (1.0 - smoothstep(0.0, 4.2, sqrt(q2))) * (0.6 + 0.4 * sin(time * 1.3 + hg * 30.0)); }
    if (h > 0.994 && sin(time * 2.0 + h * 90.0) > 0.1) col = mix(col, c3, 0.6);
  } else {
    // sparkle by day, stars by night
    if (h > 0.985 && sin(time * 3.0 + h * 90.0) > 0.55) col = mix(col, vec3(1.0, 0.99, 0.92), max(0.7 * (1.0 - uNight), uNight * 0.9));
  }
  gl_FragColor = vec4(col, 1.0);
}`;

export function waterExtraU(horror) {
  return { uRain: { value: 0 }, uBed: { value: new THREE.Color(horror ? 0x1a2a22 : 0xd8e8c0) }, uGlow: { value: new THREE.Color(horror ? 0x30ffa0 : 0xffd890) } };
}

export function waterLife(scene, W, o) {
  const { P, horror, half, sdL, seed, lanes, rimWater } = o, WL = WATER_LEVEL;
  const hs = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7 + seed * 0.37) * 43758.5453; return v - Math.floor(v); };
  const lim = rimWater ? half + 18 : half - 1.5;
  // ---- what floats: flat pads/scum in one merged mesh, and shootable buoys, crates and drums bobbing on the water ----
  const fb = new Builder(P), floatProps = []; let nFloat = 0;
  for (let gz = -lim; gz <= lim; gz += 7) for (let gx = -lim; gx <= lim; gx += 7) {
    const h0 = hs(gx, gz), x = gx + (h0 - 0.5) * 5, z = gz + (hs(gz, gx) - 0.5) * 5, s = sdL(x, z), h1 = hs(gx + 31, gz - 7);
    if (s > -1.6 || s < -26 || h1 > 0.5) continue;
    if (lanes.some((l) => Math.abs(Math.hypot(x - l.cx, z - l.cz) - l.r) < 3.5)) continue; // keep the boat lanes clear
    if (s > -5 && h1 < 0.2) { // near the bank: lily pads, or a slick of scum
      fb.at(x, WL, z, h0 * 6.283); nFloat++;
      for (let k = 0; k < 3; k++) { const a = k * 2.1 + h0 * 6, r = 0.5 + k * 0.45; if (horror) fb.cyl(0x12201a, 0.5 + k * 0.1, 0.5 + k * 0.1, 0.03, 7, Math.cos(a) * r, 0.03, Math.sin(a) * r); else { fb.cyl(0x5fae4e, 0.42, 0.42, 0.04, 7, Math.cos(a) * r, 0.03, Math.sin(a) * r); if (k === 1) fb.ball(0xff9ad0, 0.13, 0, Math.cos(a) * r, 0.14, Math.sin(a) * r); } }
    } else if (floatProps.length < 22 && Math.max(Math.abs(x), Math.abs(z)) < half + 6) {
      const pb = new Builder(P), fkind = h1 < 0.3 ? 'buoy' : h1 < 0.4 ? 'crate' : 'drum';
      if (fkind === 'buoy') { pb.cyl(horror ? P.accent : 0xff5a3a, 0.26, 0.4, 0.8, 6, 0, 0.3, 0); pb.cyl(horror ? 0x14161c : 0xffffff, 0.2, 0.26, 0.26, 6, 0, 0.82, 0); pb.gbox(horror ? P.glow : 0xffe8a0, 2.1, 0.14, 0.14, 0.14, 0, 1.06, 0); }
      else if (fkind === 'crate') { pb.box(horror ? P.metalD : 0xb07a48, 0.9, 0.5, 0.9, 0, 0.1, 0, 0.12, 0, 0.2); pb.box(horror ? P.accent : 0x7a5232, 0.94, 0.08, 0.2, 0, 0.2, 0, 0.12, 0, 0.2); }
      else { pb.cyl(horror ? 0x2a2c32 : 0x4a8ab0, 0.32, 0.32, 0.9, 7, 0, 0.12, 0, 0, 0, Math.PI / 2); }
      const fm = pb.build(undefined, { shadow: false });
      fm.position.set(x, WL, z); fm.rotation.y = h0 * 6.283; fm.userData.keepOutside = true; scene.add(fm);
      floatProps.push({ m: fm, x, z, ph: h0 * 6.283, kind: fkind, hp: fkind === 'buoy' ? 60 : 45, alive: true, ob: null });
    } else {
      fb.at(x, WL, z, h0 * 6.283); nFloat++;
      if (h1 < 0.3) { fb.cyl(horror ? P.accent : 0xff5a3a, 0.26, 0.4, 0.8, 6, 0, 0.3, 0); fb.cyl(horror ? 0x14161c : 0xffffff, 0.2, 0.26, 0.26, 6, 0, 0.82, 0); fb.gbox(horror ? P.glow : 0xffe8a0, 2.1, 0.14, 0.14, 0.14, 0, 1.06, 0); }
      else if (h1 < 0.4) { fb.box(horror ? P.metalD : 0xb07a48, 0.9, 0.5, 0.9, 0, 0.1, 0, 0.12, 0, 0.2); fb.box(horror ? P.accent : 0x7a5232, 0.94, 0.08, 0.2, 0, 0.2, 0, 0.12, 0, 0.2); }
      else { fb.cyl(horror ? 0x2a2c32 : 0x4a8ab0, 0.32, 0.32, 0.9, 7, 0, 0.12, 0, 0, 0, Math.PI / 2); }
    }
  }
  let floats = null;
  if (nFloat) { floats = fb.build(undefined, { shadow: false }); floats.userData.keepOutside = true; floats.matrixAutoUpdate = true; scene.add(floats); }

  // ---- river & canal boats on the lanes ----
  const boats = [], H2 = Math.PI / 2;
  for (let i = 0; i < lanes.length; i++) {
    const L = lanes[i], b = new Builder(P), hull = horror ? 0x22262e : [0xc8583a, 0x3aa0c0, 0xffd84a][i % 3];
    const trim = horror ? 0x3a404c : 0xfff4e4, deck = horror ? 0x181b22 : 0xe4be8a, dark = 0x12141a;
    b.cbox(hull, 1.56, 0.56, 3.2, 0, 0.16, -0.32, 0.06);
    b.tbox(hull, 1.54, 1.18, 0.56, 0.18, 0.66, 0, 0.17, 1.84, H2, 0, 0, 0, -0.11);
    b.cbox(trim, 1.66, 0.1, 3.28, 0, 0.47, -0.3, 0.03);
    b.tbox(trim, 1.6, 1.14, 0.09, 0.2, 0.88, 0, 0.49, 1.82, H2, 0, 0, 0, -0.07);
    b.box(deck, 1.38, 0.05, 3.05, 0, 0.45, -0.28);
    b.cyl(0xd8dce4, 0.07, 0.09, 0.18, 6, 0, 0.6, 1.92);
    // Stepped wheelhouse, framed windows, funnel & navigation lights
    b.tbox(horror ? 0x2c313c : 0xfaf0dc, 1.14, 0.78, 1.24, 0.88, 0.84, 0, 0.86, -0.68);
    b.cbox(horror ? trim : hull, 1.26, 0.1, 1.38, 0, 1.28, -0.68, 0.03);
    b.cyl(dark, 0.11, 0.14, 0.62, 8, 0, 1.56, -1.08);
    b.cyl(horror ? P.accent : 0xd8442f, 0.125, 0.125, 0.12, 8, 0, 1.74, -1.08);
    for (const s of [-1, 1]) {
      b.torus(horror ? dark : 0xd8442f, 0.17, 0.042, s * 0.84, 0.36, 0.35, 0, H2, 0, 8);
      b.box(horror ? dark : 0x9adcf0, 0.05, 0.28, 0.72, s * 0.54, 0.98, -0.68);
      b.gball(s < 0 ? 0xff4a3a : 0x4ae88a, 2.0, 0.055, 0, s * 0.62, 1.33, -0.35);
    }
    if (horror) {
      b.gbox(P.glow, 2.2, 0.86, 0.18, 0.06, 0, 0.98, -0.07);
      b.cbox(0x3a4236, 0.78, 0.42, 0.68, 0, 0.68, 0.78, 0.04);
    } else {
      b.box(0x9adcf0, 0.92, 0.3, 0.06, 0, 0.98, -0.07);
      b.cbox(0xc8824a, 0.74, 0.42, 0.64, -0.1, 0.68, 0.74, 0.04);
      b.box(0x7a4e28, 0.78, 0.06, 0.68, -0.1, 0.86, 0.74);
    }
    const m = b.build(undefined, { shadow: false }); m.userData.keepOutside = true; m.userData.placeholder = true; scene.add(m);
    let len = 0; const acc = [0]; for (let k = 0; k < L.pts.length; k++) { const a = L.pts[k], c = L.pts[(k + 1) % L.pts.length]; len += Math.hypot(c[0] - a[0], c[1] - a[1]); acc.push(len); }
    boats.push({ m, L, acc, len, u: (i * 0.37 + 0.1) * len, v: 2.4 + i * 0.5 });
  }

  // ---- wreckage: bits that drift where a blast went off over water, then go under ----
  const wg = new THREE.BoxGeometry(1, 1, 1), wm = new THREE.MeshLambertMaterial({ color: horror ? 0x2a2c32 : 0x9a6a42 }), wrecks = [];
  for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(wg, wm); m.visible = false; m.userData.keepOutside = true; scene.add(m); wrecks.push({ m, t: 0 }); }
  let wi = 0, fxRef = null, time = 0;
  const wreck = (x, z, n = 3) => { for (let k = 0; k < n; k++) { const px = x + (Math.random() - 0.5) * 3, pz = z + (Math.random() - 0.5) * 3; if (sdL(px, pz) > -1.2) continue; const w = wrecks[wi++ % wrecks.length]; w.t = 16 + Math.random() * 8; w.x = px; w.z = pz; w.vx = (Math.random() - 0.5) * 0.3; w.vz = (Math.random() - 0.5) * 0.3; w.ph = Math.random() * 6; w.m.scale.set(0.3 + Math.random() * 0.7, 0.14, 0.3 + Math.random() * 0.5); w.m.rotation.y = Math.random() * 6; w.m.visible = true; } };
  // spray where something lands in the water (rings are drawn by the surface itself)
  const splash = (x, z, size = 1) => {
    if (sdL(x, z) > -0.3) return;
    if (fxRef && fxRef.lit) for (let k = 0; k < Math.min(10, 3 + size * 4); k++) fxRef.lit.spawn(x + (Math.random() - 0.5) * 0.5, WL + 0.1, z + (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 2.2, 2.5 + Math.random() * 3 * Math.min(2, size), (Math.random() - 0.5) * 2.2, 0.5 + Math.random() * 0.4, 0.12, 0.05, horror ? 0x4affc0 : 0xffffff, horror ? 0x1c3a34 : 0xbfefff, 1.6, 0);
    if (size >= 1.6) wreck(x, z, 2);
  };
  const hitBoat = (b, d) => {
    if (!b || b.down > 0 || d <= 0) return;
    b.hp = (b.hp ?? 180) - d;
    b.hitRoll = (b.hitRoll ? -Math.sign(b.hitRoll) : (Math.random() < 0.5 ? 1 : -1)) * Math.min(0.32, 0.14 + d * 0.0015);
    const doSplash = W.splash || splash;
    doSplash(b.x, b.z, 0.9);
    if (fxRef && fxRef.sparks) fxRef.sparks(b.x, WL + 0.7, b.z, 4, 0xffd27a, 6);
    if (b.hp <= 0) { b.down = 28; b.hitRoll = 0; if (b.ob) b.ob.alive = false; doSplash(b.x, b.z, 2.4); wreck(b.x, b.z, 5); }
  };
  const hitFloat = (f, d) => {
    if (!f || !f.alive || d <= 0) return;
    f.hp -= d;
    const doSplash = W.splash || splash;
    doSplash(f.x, f.z, 0.8);
    if (fxRef && fxRef.sparks && (horror || f.kind !== 'crate')) fxRef.sparks(f.x, WL + 0.5, f.z, 4, horror ? 0x4affc0 : 0xffd27a, 5);
    if (f.hp <= 0) {
      f.alive = false; f.m.visible = false;
      if (f.ob) f.ob.alive = false;
      doSplash(f.x, f.z, f.kind === 'drum' ? 2.4 : 1.8);
      wreck(f.x, f.z, 3);
    }
  };
  const blast = (x, z, r, dmg) => {
    wreck(x, z, 2);
    for (const b of boats) if (b.down <= 0 && b.x !== undefined && Math.hypot(b.x - x, b.z - z) < r + 2.2) hitBoat(b, dmg);
    for (const f of floatProps) if (f.alive && Math.hypot(f.x - x, f.z - z) < r + 1.2) hitFloat(f, dmg);
  };
  const update = (dt, focus, fx) => {
    time += dt; fxRef = fx || fxRef;
    if (floats) { floats.position.y = Math.sin(time * 1.1) * 0.05; floats.visible = !focus || true; }
    for (const f of floatProps) {
      if (!f.alive) continue;
      if (!f.ob && W.obstacles) { f.ob = { x: f.x, z: f.z, hx: 0.55, hz: 0.55, h: 1.2, alive: true, hp: 1e9, edge: true, nonav: true, moving: true, kind: 'float', vehicle: { team: -1, _skipBlast: true, damage: (d) => hitFloat(f, d) } }; W.obstacles.push(f.ob); }
      f.m.position.y = WL + Math.sin(time * 1.3 + f.ph) * 0.05;
      f.m.rotation.z = Math.sin(time * 1.05 + f.ph) * 0.05;
    }
    if (W.waterU && W.waterU.uRain && W.scenery && W.scenery.weather) W.waterU.uRain.value = W.scenery.weather.rain || 0;
    for (const b of boats) {
      if (b.hp === undefined) { b.hp = 180; b.down = 0; }
      if (!b.ob && W.obstacles) { b.ob = { x: 0, z: 0, hx: 1.5, hz: 1.5, h: 1.35, alive: false, hp: 1e9, edge: true, obb: true, nonav: true, moving: true, kind: 'boat', vehicle: { team: -1, _skipBlast: true, damage: (d) => hitBoat(b, d) } }; W.obstacles.push(b.ob); }
      if (b.down > 0) {
        b.down -= dt;
        const sk = Math.min(1, (28 - b.down) / 1.8); b.m.position.y = WL - sk * 1.6; b.m.rotation.z = sk * 0.55; b.m.rotation.x = sk * 0.25;
        if (sk >= 1) b.m.visible = false;
        if (b.down <= 0) { b.hp = 180; b.u = (b.u + b.len * 0.35) % b.len; b.m.rotation.x = 0; b.m.visible = true; }
        continue;
      }
      b.u = (b.u + b.v * dt) % b.len; let k = 0; while (k < b.acc.length - 2 && b.acc[k + 1] < b.u) k++;
      const a = b.L.pts[k % b.L.pts.length], c = b.L.pts[(k + 1) % b.L.pts.length], f = (b.u - b.acc[k]) / Math.max(0.001, b.acc[k + 1] - b.acc[k]);
      b.x = a[0] + (c[0] - a[0]) * f; b.z = a[1] + (c[1] - a[1]) * f;
      b.hitRoll = (b.hitRoll || 0) * Math.exp(-4.2 * dt);
      const dmgList = b.hp < 90 ? 0.09 : 0;
      b.m.position.set(b.x, WL + Math.sin(time * 1.6 + b.len) * 0.05 - (b.hp < 90 ? 0.05 : 0), b.z);
      b.m.rotation.y = Math.atan2(c[0] - a[0], c[1] - a[1]);
      b.m.rotation.z = Math.sin(time * 1.3) * 0.03 + dmgList + Math.cos(time * 14) * b.hitRoll;
      if (b.hp < 90 && fx && fx.smoke && Math.random() < dt * 3.5) fx.smoke(b.x, WL + 0.9, b.z, 1, 0.5, horror ? 0x1e1e22 : 0xa8a098);
      if (b.ob) { b.ob.x = b.x; b.ob.z = b.z; b.ob.alive = !(W.bridges && W.bridges.near && W.bridges.near(b.x, b.z, 2.5)); }
      if (fx && fx.lit && Math.random() < dt * 5) fx.lit.spawn(b.x - Math.sin(b.m.rotation.y) * 2, WL + 0.05, b.z - Math.cos(b.m.rotation.y) * 2, 0, 0.1, 0, 0.9, 0.3, 0.6, horror ? 0x1c3a34 : 0xffffff, horror ? 0x10221f : 0xbfefff, 0, 0);
    }
    for (const w of wrecks) { if (w.t <= 0) continue; w.t -= dt; w.x += w.vx * dt; w.z += w.vz * dt; const sink = w.t < 3 ? (3 - w.t) * 0.3 : 0; w.m.position.set(w.x, WL + 0.04 + Math.sin(time * 1.7 + w.ph) * 0.04 - sink, w.z); w.m.rotation.z = Math.sin(time * 1.2 + w.ph) * 0.12; if (w.t <= 0) w.m.visible = false; }
  };
  // anything that ends up over the water goes under: returns how far down it should be drawn, 0 on land
  const sink = (x, z) => (sdL(x, z) < -0.6 && !(W.bridges && W.bridges.at(x, z)) ? WL : 0);
  const dispose = () => { if (floats) { floats.traverse((/** @type {any} */ q) => q.geometry && q.geometry.dispose()); scene.remove(floats); } for (const f of floatProps) { if (f.ob) f.ob.alive = false; f.m.traverse((/** @type {any} */ q) => q.geometry && q.geometry.dispose()); scene.remove(f.m); } for (const b of boats) { if (b.ob) b.ob.alive = false; b.m.traverse((q) => q.geometry && q.geometry.dispose()); scene.remove(b.m); } for (const w of wrecks) scene.remove(w.m); wg.dispose(); wm.dispose(); };
  return { update, splash, wreck, blast, sink, boats, dispose, floats: nFloat };
}
