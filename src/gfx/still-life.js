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
import { buildParfaitReversePiece, buildSugarGiraffePiece, buildFrostedClochePiece } from './still-life-break.js';
import { buildCandleCakePiece, buildPaperLanternsPiece, buildHatchlingCradlePiece } from './still-life-nursery.js';
import { buildSimmeringDutchOvenPiece, buildSteadfastTortoisePiece, buildDutchOvenTortoiseRestPiece } from './still-life-guardian.js';
import { buildUnhookingSilkPiece, buildMorningToastPiece, buildSleepingNewtCupPiece } from './still-life-epilogue.js';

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

    const vessel = piece((b) => addGourmetRamenBowl(b, war, false));
    const dynamicBroth = createDynamicBrothMesh(war, mat);
    disposables.push(dynamicBroth.geo);

    const skein0 = piece((b) => addContinuousWavyRamenSkein(b, war, 0));
    const skein1 = piece((b) => addContinuousWavyRamenSkein(b, war, 1));
    const skein2 = piece((b) => addContinuousWavyRamenSkein(b, war, 2));
    const skein3 = piece((b) => addContinuousWavyRamenSkein(b, war, 3));
    const heroCurl = piece((b) => addHeroCurlingNoodle(b, war));
    const naruPart = piece((b) => addNarutomakiTopping(b, war));
    const eggPart = piece((b) => addEggAndGarnishToppings(b, war));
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

export const STILL_LIFE = {
  ramen_bowl: buildRamenBowlPiece,
  realistic_newt: buildRealisticNewtPiece,
  noodle_newt_emerging: buildNoodleNewtEmergingPiece,
  parfait_reverse: buildParfaitReversePiece,
  sugar_giraffe: buildSugarGiraffePiece,
  frosted_cloche: buildFrostedClochePiece,
  candle_cake: buildCandleCakePiece,
  paper_lanterns: buildPaperLanternsPiece,
  hatchling_cradle: buildHatchlingCradlePiece,
  simmering_dutch_oven: buildSimmeringDutchOvenPiece,
  steadfast_tortoise: buildSteadfastTortoisePiece,
  dutch_oven_tortoise_rest: buildDutchOvenTortoiseRestPiece,
  unhooking_silk: buildUnhookingSilkPiece,
  morning_toast: buildMorningToastPiece,
  sleeping_newt_cup: buildSleepingNewtCupPiece,
};
