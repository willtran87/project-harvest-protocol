// @ts-check
// Scene I ('ramen_bowl') + STILL_LIFE cold-open registry:
//   1. ramen_bowl:           Suspended in pure dark void, leaning right with broth facing the screen, rotating slowly
//                            counter-clockwise while 4 wavy ramen skeins & gourmet toppings submerge unhurriedly into
//                            live rippling Tonkotsu-Shoyu broth!
//   2. realistic_newt:       Ultra-detailed 3D anatomical newt walking leftward on a slow clockwise-turning ripple plane
//   3. noodle_newt_emerging: Full-body submerged Noodle Newt emerging organically -> unbroken macro eye zoom & awakening
import * as THREE from 'three';
import { Builder, setSoft, setMatClass, setDetail } from './build.js';
import { Theme } from '../core/theme.js';
import { clamp, lerp, smooth } from '../core/util.js';
import {
  pushSweptTube,
  pushPaintedGeo,
  lerpHex,
  smoother,
  addGourmetRamenBowl,
  createDynamicBrothMesh,
  addContinuousWavyRamenSkein,
  addHeroCurlingNoodle,
  addNarutomakiTopping,
  addEggAndGarnishToppings,
  addCloudSteamPlume,
} from './still-life-sculpt.js';
import { buildRealisticNewtPiece } from './still-life-newt.js';
import { studioMat, buildNoodleNewtEmergingPiece } from './still-life-acts.js';

const TAU = Math.PI * 2;

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Scene I — "The Bowl" ('ramen_bowl'):
 * Stately, slow counter-clockwise rotation (`0.23 rad/s`) around a rightward-leaning axis while 4 hand-cut wavy
 * alkaline ramen skeins, spiral-seared Chashu, curved embossed Nori, Menma shoots, jammy Tamago, and 28-tooth
 * Narutomaki sink unhurriedly beneath the shimmering broth surface, sending slow concentric liquid waves outward.
 * @param {0 | 1} [layerOverride]
 */
export function buildRamenBowlPiece(layerOverride) {
  const prevIdx = Theme.idx, prevName = Theme.name;
  const war = (layerOverride ?? Theme.idx) === 1;
  Theme.idx = war ? 1 : 0;
  Theme.name = war ? 'horror' : 'cozy';

  const mat = studioMat(war, { rim: war ? 0.20 : 0.20 });
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const root = new THREE.Group();
  /** @type {Array<{ dispose(): void }>} */
  const disposables = [mat, glowMat];

  /** @param {(b: Builder) => void} fn */
  const piece = (fn, shadow = true) => {
    const b = new Builder();
    b.ao = war ? 0.24 : 0.14;
    fn(b);
    const g = b.build(mat, { shadow, glowMat });
    g.traverse((/** @type {any} */ o) => { if (o.geometry) disposables.push(o.geometry); });
    return g;
  };

  try {
    setSoft(war ? 0.85 : 1.35);

    const leanGroup = new THREE.Group();
    leanGroup.position.set(0.08, 0.04, 0);
    const tiltDir = new THREE.Vector3(0.495, 0.862, 0.105).normalize();
    leanGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tiltDir);
    root.add(leanGroup);

    const spinGroup = new THREE.Group();
    leanGroup.add(spinGroup);

    const vessel = piece((b) => {
      if (!war) {
        addGourmetRamenBowl(b, false, false);
        // Hand-gilded foot-ring collar & 12 embossed exterior ceramic Seigaiha/petal medallions around the donburi belly
        setMatClass(2); setDetail(0);
        b.torus(0xe2b454, 0.64, 0.014, 0, -0.25, 0, Math.PI / 2, 0, 0, 48);
        for (let m = 0; m < 12; m++) {
          const ma = (m / 12) * TAU;
          const mx = Math.cos(ma), mz = Math.sin(ma);
          b.torus(m % 2 === 0 ? 0xdca84c : 0xc44b36, 0.068, 0.008, mx * 1.03, 0.16, mz * 1.03, -0.38, ma + Math.PI / 2, 0, 16);
          b.ball(0xf6e6c4, 0.015, 1, mx * 1.04, 0.16, mz * 1.04);
        }
        setMatClass(-1);
        return;
      }
      // Larder Nine 12-Sided Cryo-Reactor Containment Vat (matches the Mecha-Newt's dorsal cryo-reactor!)
      const rProf = [
        [0.002, -0.34], [0.64, -0.34], [0.68, -0.22], [0.92, -0.02], [1.08, 0.24],
        [1.16, 0.42], [1.20, 0.48], [1.08, 0.48], [1.00, 0.20], [0.84, -0.02], [0.002, -0.06],
      ].map(([r, y]) => new THREE.Vector2(r, y));
      pushPaintedGeo(
        b,
        new THREE.LatheGeometry(rProf, 24),
        (x, y, z, nx, _ny, nz) => {
          if (y > 0.44) return 0x8ea8c6;
          const out = (nx * x + nz * z) > 0;
          if (!out) return y > 0.14 ? 0x243042 : 0x141c28;
          if (y > 0.28 && y < 0.35) return Math.sin(Math.atan2(z, x) * 16) > 0 ? 0xe2a234 : 0x18202c;
          return y > 0.10 ? 0x4c6482 : 0x2c3b50;
        },
        { matClass: 1, detail: 0 }
      );
      setMatClass(1); setDetail(0);
      b.torus(0xd47c38, 1.02, 0.022, 0, 0.14, 0, Math.PI / 2, 0, 0, 36);
      b.torus(0x7692b4, 1.15, 0.024, 0, 0.38, 0, Math.PI / 2, 0, 0, 36);
      for (let fn = 0; fn < 12; fn++) {
        const fa = (fn / 12) * TAU;
        const cx = Math.cos(fa), cz = Math.sin(fa);
        b.cbox(0x6c86a6, 0.048, 0.38, 0.11, cx * 1.05, 0.20, cz * 1.05, 0.006, 0.32, -fa, 0);
        b.ball(0xc8dcf2, 0.022, 1, cx * 1.13, 0.49, cz * 1.13);
        if (fn % 2 === 1) {
          b.cyl(0x3a4d66, 0.036, 0.042, 0.04, 10, cx * 0.96, 0.04, cz * 0.96, 0, 0, -Math.PI / 2);
        }
      }
      for (let cl = 0; cl < 4; cl++) {
        const ca = (cl / 4) * TAU + 0.65;
        const cx = Math.cos(ca), cz = Math.sin(ca);
        b.cbox(0x526a88, 0.15, 0.38, 0.19, cx * 1.08, 0.24, cz * 1.08, 0.012, 0.22, -ca, 0);
        b.cbox(0xe2a234, 0.12, 0.055, 0.21, cx * 1.06, 0.49, cz * 1.06, 0.005, 0, -ca, 0);
        // Exterior copper purge handwheel on alternating quadrant manifolds
        if (cl % 2 === 0) {
          b.torus(0xd8823c, 0.056, 0.009, cx * 1.22, 0.24, cz * 1.22, 0, ca + Math.PI / 2, 0, 14);
          b.cyl(0x98b4d4, 0.012, 0.012, 0.06, 8, cx * 1.18, 0.24, cz * 1.18, Math.PI / 2, 0, -ca + Math.PI / 2);
        }
        pushSweptTube(
          b,
          [[cx * 1.16, 0.28, cz * 1.16], [cx * 1.28, 0.06, cz * 1.28], [cx * 0.96, -0.22, cz * 0.96]],
          () => 0.025,
          { tubularSegs: 12, radialSegs: 8, color: 0x202c3c, matClass: 1, detail: 0 }
        );
      }
      // Front analog pressure dial & sight-glass on exterior wall
      b.cyl(0xdca032, 0.095, 0.10, 0.05, 18, 0, 0.18, 1.08, Math.PI / 2, 0, 0);
      setMatClass(2);
      b.cyl(0xf4eee0, 0.074, 0.074, 0.056, 18, 0, 0.18, 1.086, Math.PI / 2, 0, 0);
      b.cbox(0xc4362c, 0.008, 0.052, 0.012, 0.01, 0.19, 1.116, 0.001, 0, 0, -0.55);
      setMatClass(-1);
      b.torus(0x62d8ff, 0.88, 0.011, 0, 0.42, 0, Math.PI / 2, 0, 0, 44);
      for (let st = 0; st < 6; st++) {
        const sa = (st / 6) * TAU + 0.52;
        b.gball(st % 2 === 0 ? 0x62d8ff : 0xff78dc, 2.05, 0.015, 1, Math.cos(sa) * 1.17, 0.39, Math.sin(sa) * 1.17);
      }
    });
    const dynamicBroth = createDynamicBrothMesh(war, mat);
    disposables.push(dynamicBroth.geo);

    /** @param {Builder} b @param {number} qIdx */
    const addWarStatorQuadrant = (b, qIdx) => {
      const a0 = (qIdx / 4) * TAU;
      setMatClass(1); setDetail(0);
      /** @type {Array<[number, number, number]>} */
      const arcPts = [];
      for (let k = 0; k <= 12; k++) {
        const a = a0 + (k / 12) * (TAU * 0.22);
        const r = 0.56 + Math.sin((k / 12) * Math.PI * 3) * 0.06;
        arcPts.push([Math.cos(a) * r, 0.26 + (k % 2) * 0.015, Math.sin(a) * r]);
      }
      pushSweptTube(b, arcPts, () => 0.026, {
        tubularSegs: 18, radialSegs: 8, color: qIdx % 2 === 0 ? 0xd8823c : 0x7c98b8, matClass: 1, detail: 0,
      });
      const ma = a0 + TAU * 0.11;
      b.cbox(0x88a4c6, 0.055, 0.048, 0.52, Math.cos(ma) * 0.44, 0.25, Math.sin(ma) * 0.44, 0.006, 0, -ma, 0);
      setMatClass(-1);
      b.gball(qIdx % 2 === 0 ? 0x62d8ff : 0xff78dc, 2.15, 0.026, 1, Math.cos(ma) * 0.68, 0.29, Math.sin(ma) * 0.68);
    };

    const skein0 = piece((b) => (!war ? addContinuousWavyRamenSkein(b, false, 0) : addWarStatorQuadrant(b, 0)));
    const skein1 = piece((b) => (!war ? addContinuousWavyRamenSkein(b, false, 1) : addWarStatorQuadrant(b, 1)));
    const skein2 = piece((b) => (!war ? addContinuousWavyRamenSkein(b, false, 2) : addWarStatorQuadrant(b, 2)));
    const skein3 = piece((b) => (!war ? addContinuousWavyRamenSkein(b, false, 3) : addWarStatorQuadrant(b, 3)));
    const heroCurl = piece((b) => {
      if (!war) { addHeroCurlingNoodle(b, false); return; }
      // Articulated Rear Radome & Twin Sensor Whip Antennas docking into the reactor rim!
      setMatClass(1); setDetail(0);
      b.cyl(0x5c7696, 0.16, 0.07, 0.07, 16, -0.32, 0.52, -0.68, -0.55, 0.3, 0);
      for (const s of [-1, 1]) {
        pushSweptTube(
          b,
          [[s * 0.44, 0.42, -0.62], [s * 0.54, 0.88, -0.82]],
          (u) => lerp(0.018, 0.006, u),
          { tubularSegs: 10, radialSegs: 6, color: 0xb4cce8, matClass: 1, detail: 0 }
        );
      }
      setMatClass(-1);
      b.gball(0xffa43e, 2.25, 0.028, 1, 0.54, 0.88, -0.82);
    });
    const naruPart = piece((b) => {
      if (!war) { addNarutomakiTopping(b, false); return; }
      // 12-Pin Caged Micro-Capacitor Ring & Plasma Containment Halo!
      setMatClass(1); setDetail(0);
      b.torus(0x5c7696, 0.64, 0.022, 0, 0.25, 0, Math.PI / 2, 0, 0, 36);
      for (let cp = 0; cp < 12; cp++) {
        const ca = (cp / 12) * TAU + 0.26;
        const px = Math.cos(ca) * 0.64, pz = Math.sin(ca) * 0.64;
        b.cyl(0x465c78, 0.038, 0.042, 0.09, 10, px, 0.29, pz);
        b.torus(0x98b4d4, 0.040, 0.005, px, 0.34, pz, 0, ca, 0, 10);
      }
      setMatClass(-1);
      b.torus(0xff78dc, 0.42, 0.013, 0, 0.28, 0, Math.PI / 2, 0, 0, 36);
      for (let cp = 0; cp < 12; cp++) {
        const ca = (cp / 12) * TAU + 0.26;
        b.gball(cp % 2 === 0 ? 0x62d8ff : 0xff78dc, 2.25, 0.025, 1, Math.cos(ca) * 0.64, 0.345, Math.sin(ca) * 0.64);
      }
    });
    const eggPart = piece((b) => {
      if (!war) {
        addEggAndGarnishToppings(b, false);
        // Toasted white & black sesame seeds, crisp scallion rings & crimson chili threads floating on the garnish raft
        setMatClass(6); setDetail(0);
        for (let sc = 0; sc < 6; sc++) {
          const sa = sc * 1.05 + 0.35;
          const sr = 0.24 + (sc % 3) * 0.16;
          b.torus(sc % 2 === 0 ? 0x52b638 : 0xa8e46a, 0.038, 0.009, Math.cos(sa) * sr, 0.245, Math.sin(sa) * sr, Math.PI / 2 + 0.10, sa, 0, 14);
        }
        for (let ss = 0; ss < 18; ss++) {
          const sa = ss * 2.39996;
          const sr = 0.16 + ((ss * 19) % 13) * 0.044;
          b.ball(ss % 4 === 0 ? 0x221a16 : 0xfbf0d4, 0.011, 1, Math.cos(sa) * sr, 0.242, Math.sin(sa) * sr, 1.45, 0.55, 0.85);
        }
        setMatClass(2);
        for (let ct = 0; ct < 4; ct++) {
          const ca = (ct / 4) * TAU + 0.8;
          pushSweptTube(
            b,
            [
              [Math.cos(ca) * 0.20, 0.252, Math.sin(ca) * 0.20],
              [Math.cos(ca + 0.28) * 0.31, 0.270, Math.sin(ca + 0.28) * 0.31],
              [Math.cos(ca + 0.52) * 0.38, 0.248, Math.sin(ca + 0.52) * 0.38],
            ],
            () => 0.0045,
            { tubularSegs: 10, radialSegs: 5, color: 0xd83226, matClass: 2, detail: 0 }
          );
        }
        setMatClass(-1);
        return;
      }
      // Stepped Central Neural Turbine Rotor Core & Copper Induction Collar!
      setMatClass(1); setDetail(0);
      b.cyl(0x36485e, 0.27, 0.32, 0.18, 20, 0, 0.22, 0);
      b.cyl(0x7c98b8, 0.16, 0.20, 0.14, 18, 0, 0.34, 0);
      b.torus(0xd47c38, 0.22, 0.018, 0, 0.31, 0, Math.PI / 2, 0, 0, 28);
      setMatClass(-1);
      b.gball(0x62d8ff, 2.45, 0.115, 2, 0, 0.42, 0, 1.15, 0.65, 1.15);
    });
    spinGroup.add(vessel, dynamicBroth.mesh, skein0, skein1, skein2, skein3, heroCurl, naruPart, eggPart);

    // 8 Slow-Expanding Concentric Broth Ripple Rings across the liquid surface!
    /** @type {THREE.Group[]} */
    const brothRipples = [];
    for (let i = 0; i < 8; i++) {
      const br = piece((b) => {
        const cOuter = war ? 0xff78dc : 0xfff0ba;
        const cInner = war ? 0x9e3b86 : 0xf4ae3e;
        pushSweptTube(
          b,
          Array.from({ length: 32 }, (_, k) => [Math.cos((k / 32) * TAU), 0, Math.sin((k / 32) * TAU)]),
          () => 0.011,
          { closed: true, tubularSegs: 48, radialSegs: 6, color: cOuter, glow: 1.80 }
        );
        pushSweptTube(
          b,
          Array.from({ length: 26 }, (_, k) => [Math.cos((k / 26) * TAU) * 0.66, 0, Math.sin((k / 26) * TAU) * 0.66]),
          () => 0.008,
          { closed: true, tubularSegs: 38, radialSegs: 6, color: cInner, glow: 1.35 }
        );
      }, false);
      br.visible = false;
      spinGroup.add(br);
      brothRipples.push(br);
    }

    /** @type {Array<{ node: THREE.Group, r: number, a0: number }>} */
    const oilDrops = [];
    for (let i = 0; i < 18; i++) {
      const a0 = i * 2.39996;
      const r = 0.20 + ((i * 37) % 13) * 0.052;
      const dr = piece((b) => {
        b.gball(war ? 0xff78dc : (i % 3 === 0 ? 0xfff4c6 : 0xffd268), war ? 1.85 : 1.45, 0.013 + (i % 3) * 0.004, 1, 0, 0, 0, 1.5, 0.32, 1.5);
      }, false);
      spinGroup.add(dr);
      oilDrops.push({ node: dr, r, a0 });
    }

    /** @type {THREE.Group[]} */
    const plumes = [];
    for (let i = 0; i < 3; i++) {
      const pl = piece((b) => addCloudSteamPlume(b, war, i), false);
      spinGroup.add(pl);
      plumes.push(pl);
    }

    const rnd = mulberry(9041);
    /** @type {Array<{ node: THREE.Group, r: number, a0: number, y0: number, spd: number }>} */
    const motes = [];
    for (let i = 0; i < 16; i++) {
      const a0 = (i / 16) * TAU + (rnd() - 0.5) * 0.25;
      const r = 1.45 + rnd() * 1.05, y0 = -0.65 + rnd() * 1.55;
      const node = piece((b) => {
        if (!war && i % 3 !== 0) b.gball(0xffe29a, 1.35, 0.015 + (i % 3) * 0.005, 1);
        else b.gball(i % 2 ? 0xff78dc : 0xffd468, 1.85, 0.018, 1);
      }, false);
      root.add(node);
      motes.push({ node, r, a0, y0, spd: 0.055 + rnd() * 0.04 });
    }

    // Slow, meditative submergence schedule (`1.05s .. 8.80s` across the 12.2s act!)
    const IMPULSE_EVENTS = [
      { t0: 1.05, x: 0.00, z: -0.04, amp: 0.052, maxR: 0.86 },
      { t0: 2.15, x: -0.08, z: 0.05, amp: 0.050, maxR: 0.78 },
      { t0: 3.25, x: 0.07, z: -0.08, amp: 0.048, maxR: 0.78 },
      { t0: 4.30, x: -0.04, z: -0.10, amp: 0.045, maxR: 0.76 },
      { t0: 5.20, x: 0.14, z: -0.18, amp: 0.038, maxR: 0.66 },
      { t0: 6.20, x: -0.20, z: 0.10, amp: 0.046, maxR: 0.66 },
      { t0: 7.25, x: 0.08, z: 0.18, amp: 0.044, maxR: 0.68 },
      { t0: 8.80, x: 0.00, z: 0.02, amp: 0.034, maxR: 0.84 },
    ];

    /**
     * Slow, meditative pouring descent (`lead = 1.75s`) -> deep submergence beneath `y = 0.215` -> slow buoyant float!
     * @param {THREE.Group} grp
     * @param {number} t
     * @param {number} tContact
     * @param {number} dunkDepth
     * @param {number} phase
     * @param {boolean} assemble
     */
    const applySubmerge = (grp, t, tContact, dunkDepth, phase, assemble) => {
      if (!assemble) {
        grp.visible = true;
        grp.position.set(0, 0, 0);
        grp.rotation.set(0, 0, 0);
        grp.scale.set(1, 1, 1);
        return;
      }
      const lead = 1.75;
      if (t < tContact - lead) {
        grp.visible = false;
        return;
      }
      grp.visible = true;
      const swayX = Math.sin(t * 1.15 + phase) * 0.012;
      const swayZ = Math.cos(t * 0.98 + phase * 1.3) * 0.012;
      if (t < tContact) {
        const u = clamp((t - (tContact - lead)) / lead, 0, 1);
        const s = smoother(u);
        const dy = lerp(0.48, -dunkDepth * 0.85, s);
        const fadeScale = smoother(clamp(u / 0.40, 0, 1));
        const sxz = lerp(0.84, 1.04, s) * fadeScale;
        const sy = lerp(1.38, 0.92, s) * fadeScale;
        // Progressive pouring tilt (`pourTilt`) so one side of the supple noodle fold dips into the liquid first!
        const pourTilt = Math.sin(u * Math.PI) * 0.28;
        grp.position.set(swayX * s + Math.cos(phase) * (1 - s) * 0.08, dy, swayZ * s + Math.sin(phase) * (1 - s) * 0.08);
        grp.rotation.set(
          ((1 - s) * 0.22 + pourTilt) * Math.cos(phase),
          (1 - s) * 0.32 * (phase % 2 ? 1 : -1),
          ((1 - s) * 0.16 + pourTilt * 0.8) * Math.sin(phase)
        );
        grp.scale.set(Math.max(0.001, sxz), Math.max(0.001, sy), Math.max(0.001, sxz));
      } else {
        const age = t - tContact;
        // Very slow, viscous buoyant rebound (`2.30 rad/s` with `0.95` damping) + continuous liquid wave-roll!
        const env = Math.exp(-age * 0.95);
        const dy = -dunkDepth * env * Math.cos(age * 2.30 - 0.36) + Math.sin(t * 1.25 + phase) * 0.009;
        const squish = env * Math.sin(age * 2.30);
        const sxz = 1 + squish * 0.038;
        const sy = 1 - squish * 0.050;
        grp.position.set(swayX, dy, swayZ);
        grp.rotation.set(
          Math.sin(t * 1.15 + phase) * 0.022 + env * Math.sin(age * 2.6) * 0.09 * Math.cos(phase),
          env * Math.sin(age * 1.7) * 0.07 * (phase % 2 ? 1 : -1),
          Math.cos(t * 1.05 + phase) * 0.022 + env * Math.cos(age * 2.6) * 0.09 * Math.sin(phase)
        );
        grp.scale.set(sxz, sy, sxz);
      }
    };

    const applyPose = (t, assemble = false) => {
      // Very slow, dramatic counter-clockwise rotation (`0.16 rad/s`)
      spinGroup.rotation.y = -0.34 + t * 0.16;
      leanGroup.position.y = 0.04 + Math.sin(t * 0.52) * 0.024;
      vessel.position.set(0, 0, 0);

      applySubmerge(skein0, t, 1.05, 0.22, 1.0, assemble);
      applySubmerge(skein1, t, 2.15, 0.21, 2.0, assemble);
      applySubmerge(skein2, t, 3.25, 0.20, 3.0, assemble);
      applySubmerge(skein3, t, 4.30, 0.19, 4.0, assemble);
      applySubmerge(heroCurl, t, 5.20, 0.16, 5.0, assemble);
      applySubmerge(eggPart, t, 6.20, 0.18, 6.0, assemble);
      applySubmerge(naruPart, t, 7.25, 0.18, 7.0, assemble);

      /** @type {Array<{ x: number, z: number, age: number, amp: number }>} */
      const activeImpulses = [];
      for (let i = 0; i < IMPULSE_EVENTS.length; i++) {
        const ev = IMPULSE_EVENTS[i];
        const age = assemble ? t - ev.t0 : -1;
        if (age > 0 && age < 3.8) {
          activeImpulses.push({ x: ev.x, z: ev.z, age, amp: ev.amp });
        }
        const ring = brothRipples[i];
        const ringLife = 2.85;
        if (assemble && age > 0.01 && age < ringLife) {
          const u = age / ringLife;
          const rad = lerp(0.08, ev.maxR, Math.pow(u, 0.72));
          const thin = Math.max(0.01, (1 - u) * (1 - u * 0.35));
          ring.visible = true;
          ring.position.set(ev.x, 0.225 + (1 - u) * 0.012, ev.z);
          ring.scale.set(rad, thin, rad);
        } else {
          ring.visible = false;
        }
      }
      dynamicBroth.updateWaves(t, activeImpulses);

      for (let i = 0; i < oilDrops.length; i++) {
        const od = oilDrops[i];
        const a = od.a0 + t * 0.095 * (i % 2 ? 1 : -1);
        const x = Math.cos(a) * od.r;
        const z = Math.sin(a) * od.r;
        let bob = Math.sin(od.r * 8.5 - t * 1.85) * 0.008;
        for (let k = 0; k < activeImpulses.length; k++) {
          const imp = activeImpulses[k];
          const d = Math.hypot(x - imp.x, z - imp.z);
          const front = imp.age * 0.44;
          bob += Math.cos((d - front) * 23.0) * Math.exp(-((d - front) ** 2) / 0.042) * imp.amp * (1 - imp.age / 3.8) * 0.8;
        }
        od.node.position.set(x, 0.223 + bob, z);
      }

      const steamReady = assemble ? smooth(clamp((t - 0.8) / 2.6, 0, 1)) : 1;
      for (let i = 0; i < plumes.length; i++) {
        const p = (t * 0.19 + i / 3) % 1;
        const a = (i / 3) * TAU + 0.5;
        plumes[i].position.set(Math.cos(a) * 0.22, 0.46 + p * 0.56, Math.sin(a) * 0.22);
        plumes[i].rotation.y = -a + p * 0.7;
        const sc = Math.sin(p * Math.PI) * steamReady;
        plumes[i].scale.setScalar(Math.max(0.001, sc));
      }

      for (let i = 0; i < motes.length; i++) {
        const m = motes[i], ang = m.a0 + t * m.spd;
        m.node.position.set(Math.cos(ang) * m.r, m.y0 + Math.sin(t * 0.65 + i) * 0.05, Math.sin(ang) * m.r);
      }
    };
    applyPose(0, false);

    return {
      root,
      mat,
      /** @param {number} t @param {{ spread?: number, assemble?: boolean }} [opts] */
      update(t, opts) {
        const assemble = opts ? (opts.assemble ?? (opts.spread !== undefined)) : false;
        applyPose(t, assemble);
      },
      dispose() {
        for (const d of disposables) d.dispose();
      },
    };
  } finally {
    setSoft(1); setMatClass(-1); setDetail(-1);
    Theme.idx = prevIdx; Theme.name = prevName;
  }
}

/** @type {Record<string, (layerOverride?: 0 | 1) => { root: THREE.Group, mat: THREE.Material, eyeAnchor?: THREE.Object3D, update(t: number, opts?: any): void, dispose(): void }>} */
export const STILL_LIFE = {
  ramen_bowl: buildRamenBowlPiece,
  realistic_newt: buildRealisticNewtPiece,
  noodle_newt_emerging: buildNoodleNewtEmergingPiece,
};

/** @type {Record<string, Promise<void> | undefined>} */
const _chapterLoads = {};
/** @type {Record<string, boolean>} */
const _chapterReady = { intro: true };

/** @param {string} [id] */
export function isStillLifeChapterLoaded(id = 'intro') {
  if (id === 'all') return !!(_chapterReady.break && _chapterReady.nursery && _chapterReady.guardian && _chapterReady.epilogue);
  return !!(_chapterReady[id] || id === 'intro');
}

/** @param {string} [id] */
export function ensureStillLifeChapter(id = 'all') {
  if (id === 'intro' || isStillLifeChapterLoaded(id)) return Promise.resolve();
  if (id === 'all') {
    return Promise.all([
      ensureStillLifeChapter('break'),
      ensureStillLifeChapter('nursery'),
      ensureStillLifeChapter('guardian'),
      ensureStillLifeChapter('epilogue'),
    ]).then(() => {});
  }
  if (_chapterLoads[id]) return /** @type {Promise<void>} */ (_chapterLoads[id]);
  let p;
  if (id === 'break') {
    p = import('./still-life-break.js').then((m) => {
      STILL_LIFE.parfait_reverse = m.buildParfaitReversePiece;
      STILL_LIFE.sugar_giraffe = m.buildSugarGiraffePiece;
      STILL_LIFE.frosted_cloche = m.buildFrostedClochePiece;
      _chapterReady.break = true;
    });
  } else if (id === 'nursery') {
    p = import('./still-life-nursery.js').then((m) => {
      STILL_LIFE.candle_cake = m.buildCandleCakePiece;
      STILL_LIFE.paper_lanterns = m.buildPaperLanternsPiece;
      STILL_LIFE.hatchling_cradle = m.buildHatchlingCradlePiece;
      _chapterReady.nursery = true;
    });
  } else if (id === 'guardian') {
    p = import('./still-life-guardian.js').then((m) => {
      STILL_LIFE.simmering_dutch_oven = m.buildSimmeringDutchOvenPiece;
      STILL_LIFE.steadfast_tortoise = m.buildSteadfastTortoisePiece;
      STILL_LIFE.dutch_oven_tortoise_rest = m.buildDutchOvenTortoiseRestPiece;
      _chapterReady.guardian = true;
    });
  } else if (id === 'epilogue') {
    p = import('./still-life-epilogue.js').then((m) => {
      STILL_LIFE.unhooking_silk = m.buildUnhookingSilkPiece;
      STILL_LIFE.morning_toast = m.buildMorningToastPiece;
      STILL_LIFE.sleeping_newt_cup = m.buildSleepingNewtCupPiece;
      _chapterReady.epilogue = true;
    });
  } else {
    return Promise.resolve();
  }
  _chapterLoads[id] = p;
  return p;
}
