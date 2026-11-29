// @ts-check
// Ultra-detailed 88x60 Golden Amphibian Head + 96x20 Macro-Grade Articulated Iris & Eyelid Assembly for Scene III.
import * as THREE from 'three';
import { Builder, setMatClass, setDetail } from './build.js';
import { clamp, lerp } from '../core/util.js';
import { pushSweptTube, pushPaintedGeo, lerpHex, smoother } from './still-life-sculpt.js';

const TAU = Math.PI * 2;

/**
 * Build a complete macro-grade articulated amphibian eye assembly (96x20 stromal-ridge iris, 41 starlight signatures,
 * dual corneal catchlights, and 56x28 smooth almond eyelids with tapered lash ridges) fitted inside the head socket!
 * @param {(fn: (b: Builder) => void, shadow?: boolean) => THREE.Group} piece
 * @param {boolean} war
 * @param {number} side +1 (foreground camera-facing eye) | -1 (far eye)
 */
export function buildEmbeddedMacroEye(piece, war, side) {
  const wrap = new THREE.Group();
  wrap.position.set(side * 0.418, 0.082, 0.412);
  wrap.rotation.set(-0.06, side * 0.48, 0);
  const eyeScale = 0.168;
  wrap.scale.setScalar(eyeScale);

  // Double-folded orbital socket cushion
  wrap.add(piece((b) => {
    setMatClass(war ? 1 : 6); setDetail(war ? 9 : 0);
    b.torus(war ? 0x262f3c : 0xecbe58, 0.99, 0.145, 0, 0, -0.10, 0, 0, 0, 52);
    if (!war) b.torus(0xdca43e, 1.07, 0.055, 0, 0, -0.15, 0, 0, 0, 48);
    setMatClass(-1); setDetail(-1);
  }));

  const sclera = piece((b) => {
    setMatClass(war ? 8 : 2); setDetail(0);
    b.ball(war ? 0x0d121a : 0xfaf6ee, 0.96, 3, 0, 0, -0.37, 1.03, 0.98, 0.56);
    setMatClass(-1); setDetail(-1);
  }, false);
  wrap.add(sclera);

  // 96x20 High-Resolution Sculpted Botanical Emerald-to-Amber Iris with 3D Stromal Ridges & Collarette Ring!
  const iris = piece((b) => {
    const iRings = 20, iSegs = 96;
    const rInner = 0.33, rOuter = 0.675;
    const irGeo = new THREE.RingGeometry(rInner, rOuter, iSegs, iRings);
    const ip = irGeo.attributes.position;
    for (let i = 0; i < ip.count; i++) {
      const x = ip.getX(i), y = ip.getY(i);
      const r = Math.hypot(x, y);
      const a = Math.atan2(y, x);
      const u = clamp((r - rInner) / (rOuter - rInner), 0, 1);
      const collarette = Math.exp(-(((u - 0.30) / 0.08) ** 2)) * 0.014;
      const ridge = (Math.sin(a * 42) * 0.008 + Math.cos(a * 84) * 0.004) * Math.sin(u * Math.PI);
      ip.setXYZ(i, x, y, lerp(0.212, 0.268, u) + collarette + ridge);
    }
    pushPaintedGeo(b, irGeo, (x, y) => {
      const r = Math.hypot(x, y);
      const a = Math.atan2(y, x);
      const u = clamp((r - rInner) / (rOuter - rInner), 0, 1);
      const fiber = 0.5 + 0.30 * Math.sin(a * 38 + u * 2.8) + 0.16 * Math.cos(a * 76 - u * 3.4) + 0.08 * Math.sin(a * 114);

      if (war) {
        if (u > 0.88) return 0x240b22;
        if (u < 0.28) return lerpHex(0xffb8ec, 0xff78dc, fiber);
        return lerpHex(0x6e1f5e, 0xff78dc, fiber * (1 - u * 0.45));
      }
      if (u > 0.87) return lerpHex(0x143016, 0x08150a, (u - 0.87) / 0.13);
      if (u < 0.32) {
        const cu = u / 0.32;
        const gold = lerpHex(0xf29e20, 0xffe670, fiber);
        const green = lerpHex(0x3aa62e, 0x96ef5a, fiber);
        return lerpHex(gold, green, cu * cu);
      }
      const crescent = Math.max(0, Math.cos(a + side * 0.55)) * 0.24;
      return lerpHex(0x248820, 0xa8f866, clamp(fiber * 1.04 + crescent - (u - 0.5) * 0.22, 0, 1));
    }, { matClass: 7, detail: 0 });
  }, false);
  wrap.add(iris);

  const pupil = piece((b) => {
    setMatClass(8); setDetail(0);
    b.cyl(0x030504, 0.35, 0.35, 0.03, 48, 0, 0, 0.205, Math.PI / 2, 0, 0);
    // 41 Luminous Starlight Signatures
    for (let i = 0; i < 41; i++) {
      const inner = i < 17;
      const a = (inner ? i / 17 : (i - 17) / 24) * TAU + (inner ? 0.2 : 0);
      const r = inner ? 0.14 : 0.26;
      const col = i % 5 === 0 ? 0xff78dc : i % 3 === 0 ? 0xb0f870 : 0xffebb8;
      b.gball(col, 2.05, inner ? 0.011 : 0.013, 0, Math.cos(a) * r, Math.sin(a) * r, 0.245);
    }
    /** @type {Array<[number, number, number]>} */
    const arcPts = [];
    for (let i = 0; i <= 14; i++) {
      const a = 2.02 + (i / 14) * 0.82;
      arcPts.push([Math.cos(a) * 0.44, Math.sin(a) * 0.44, 0.335]);
    }
    pushSweptTube(b, arcPts, (u) => 0.012 + Math.sin(u * Math.PI) * 0.023, {
      tubularSegs: 20,
      radialSegs: 8,
      color: 0xffffff,
      glow: 2.15,
    });
    b.gball(0xffffff, 2.25, 0.078, 1, -0.22, 0.24, 0.35);
    b.gball(0xfff4c8, 1.85, 0.038, 1, 0.19, -0.19, 0.35);
    setMatClass(-1); setDetail(-1);
  }, false);
  wrap.add(pupil);

  const makeLid = (upper) => {
    const grp = new THREE.Group();
    grp.position.set(0, 0, -0.18);
    grp.add(piece((b) => {
      const lidGeo = new THREE.SphereGeometry(upper ? 1.03 : 1.02, 56, 28, 0, Math.PI, upper ? 0 : Math.PI / 2, Math.PI / 2);
      lidGeo.scale(1.05, 1.00, 0.76);
      const lp = lidGeo.attributes.position;
      for (let i = 0; i < lp.count; i++) {
        const x = lp.getX(i), y = lp.getY(i), z = lp.getZ(i);
        const nearMargin = clamp(1 - Math.abs(y) / 0.44, 0, 1);
        const sCurve = Math.sin((x / 1.05) * Math.PI * 0.85) * 0.052 * side + (1 - (x / 1.05) ** 2) * 0.024;
        const crease = upper ? Math.exp(-(((Math.abs(y) - 0.52) / 0.07) ** 2)) * -0.015 : 0;
        lp.setXYZ(i, x, y + sCurve * nearMargin, z + crease);
      }
      pushPaintedGeo(
        b,
        lidGeo,
        (_x, y) => (war ? (upper ? 0x2c3542 : 0x222a36) : upper ? lerpHex(0xf6d574, 0xe6ae46, clamp(y / 0.85, 0, 0.68)) : 0xedc45e),
        { matClass: war ? 1 : 6, detail: war ? 9 : 0 }
      );

      /** @type {Array<[number, number, number]>} */
      const lashPts = [];
      for (let i = 0; i <= 32; i++) {
        const phi = 0.08 + (i / 32) * (Math.PI - 0.16);
        const x = -1.065 * Math.cos(phi);
        const z = 0.805 * Math.sin(phi);
        const y = Math.sin((x / 1.05) * Math.PI * 0.85) * 0.052 * side + (1 - (x / 1.05) ** 2) * 0.024 + (upper ? 0.014 : -0.012);
        lashPts.push([x, y, z]);
      }
      pushSweptTube(b, lashPts, (u) => (upper ? 0.048 : 0.022) * (0.45 + 0.55 * Math.sin(u * Math.PI)), {
        tubularSegs: 36,
        radialSegs: 8,
        color: war ? (upper ? 0xff78dc : 0x485468) : (upper ? 0x381c0c : 0x6e4222),
        glow: war && upper ? 1.85 : 0,
        matClass: 2,
        detail: 0,
      });
      if (!upper && !war) {
        // Glistening champagne-gold tear meniscus along the lower eyelid margin!
        /** @type {Array<[number, number, number]>} */
        const tearPts = [];
        for (let i = 4; i <= 28; i++) {
          const phi = 0.08 + (i / 32) * (Math.PI - 0.16);
          const x = -1.045 * Math.cos(phi);
          const z = 0.795 * Math.sin(phi);
          const y = Math.sin((x / 1.05) * Math.PI * 0.85) * 0.052 * side + (1 - (x / 1.05) ** 2) * 0.024 + 0.012;
          tearPts.push([x, y, z]);
        }
        pushSweptTube(b, tearPts, (u) => 0.012 * Math.sin(u * Math.PI), {
          tubularSegs: 24,
          radialSegs: 6,
          color: 0xfff5d6,
          glow: 1.55,
        });
      }
    }));
    return grp;
  };

  const upperLid = makeLid(true);
  const lowerLid = makeLid(false);
  wrap.add(upperLid, lowerLid);

  const focusAnchor = new THREE.Object3D();
  focusAnchor.position.set(0, 0, 0.25);
  wrap.add(focusAnchor);

  return {
    group: wrap,
    focusAnchor,
    /** @param {number} t @param {number} openK */
    setOpen(t, openK) {
      const raw = clamp(openK, 0, 1);
      const flutter = raw > 0.01 && raw < 0.24 ? Math.sin(t * 22) * 0.032 * Math.sin((raw / 0.24) * Math.PI) : 0;
      const k = smoother(raw);
      const settle = k > 0.65 ? Math.sin(((k - 0.65) / 0.35) * Math.PI) * 0.035 : 0;

      upperLid.rotation.x = lerp(0.0, -1.08, k) - flutter - settle;
      lowerLid.rotation.x = lerp(0.0, 0.92, k) + flutter * 0.5 + settle * 0.6;

      const vis = raw > 0.015;
      sclera.visible = vis;
      iris.visible = vis;
      pupil.visible = vis;
      if (vis) {
        const awake = smoother(clamp((k - 0.72) / 0.28, 0, 1));
        const saccX = Math.sin(t * 1.15) * 0.018 * awake;
        const saccY = Math.cos(t * 0.85) * 0.012 * awake;
        const dilate = lerp(1.16, 0.93, k) + Math.sin(t * 1.3) * 0.014;
        iris.position.set(saccX, saccY, 0);
        pupil.position.set(saccX * 1.15, saccY * 1.15, 0);
        iris.scale.set(dilate, dilate, 1);
        pupil.scale.set(lerp(1.24, 0.86, k), lerp(1.24, 0.86, k), 1);
        pupil.rotation.z = t * 0.035;
      }
    },
  };
}

/**
 * Ultra-Detailed (88x60) Sculpted Golden Dough Amphibian Head:
 * Recessed orbital sockets + brow cushions, sculpted smiling lip cushions + corner dimples, raised nostril rims,
 * 3D golden dough freckles, gular throat folds, rosy-peach cheek blushes, and crisp scallion garnish rings!
 * @param {Builder} b
 * @param {boolean} war
 */
export function addHighDetailNewtHead(b, war) {
  if (war) {
    setMatClass(1); setDetail(9);
    b.rbox(0x303946, 1.18, 0.72, 0.96, 0, 0.02, 0, 0.20);
    b.cbox(0x1b222c, 0.90, 0.20, 0.76, 0, -0.21, 0.08, 0.04);
    b.gbox(0xff78dc, 1.85, 0.34, 0.026, 0.035, 0, -0.08, 0.49);
    setMatClass(-1); setDetail(-1);
    return;
  }

  const headGeo = new THREE.SphereGeometry(0.535, 88, 60);
  const pos = headGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i) / 0.535;
    const ny = pos.getY(i) / 0.535;
    const nz = pos.getZ(i) / 0.535;
    let x = pos.getX(i) * 1.26;
    let y = pos.getY(i) * 0.84;
    let z = pos.getZ(i) * 1.04;

    for (const s of [-1, 1]) {
      const dx = (x - s * 0.418) / 0.215;
      const dy = (y - 0.082) / 0.205;
      const dz = (z - 0.412) / 0.215;
      const d = Math.hypot(dx, dy, dz);
      if (d < 1.34) {
        if (d < 1.02) {
          const rec = Math.cos((d / 1.02) * Math.PI * 0.5);
          x -= nx * 0.145 * rec;
          y -= ny * 0.125 * rec;
          z -= nz * 0.155 * rec;
        } else {
          const rimW = Math.sin(((d - 1.02) / 0.32) * Math.PI);
          const browBoost = dy > 0 ? 1.32 : 0.68;
          x += nx * 0.016 * rimW * browBoost;
          y += ny * 0.024 * rimW * browBoost;
          z += nz * 0.016 * rimW * browBoost;
        }
      }
    }

    // Plump cheek pads + smiling lip cushion + subtle 3D crown freckles + gular throat folds
    const cheek = Math.exp(-((y + 0.09) ** 2) / 0.032) * Math.exp(-((z - 0.12) ** 2) / 0.11);
    x *= 1 + 0.092 * cheek;

    if (z > 0.38 && Math.abs(x) < 0.36) {
      const smileY = -0.086 + ((x / 0.30) ** 2) * 0.072;
      const lipRoll = Math.exp(-(((y - (smileY + 0.026)) / 0.028) ** 2)) * 0.014;
      z += lipRoll;
    }

    if (y > 0.18) {
      const bump = Math.max(0, Math.sin(x * 32 + z * 28) * Math.cos(x * 20 - z * 38) - 0.56);
      y += bump * 0.014;
    }

    if (y < -0.20 && z > -0.28 && z < 0.34) {
      y += Math.sin(z * 32) * 0.014 * Math.exp(-((y + 0.32) ** 2) / 0.022);
    }
    if (z > 0.24) {
      const su = (z - 0.24) / 0.33;
      y += 0.030 * su * su * (1 - Math.min(1, Math.abs(x) / 0.46));
    }
    pos.setXYZ(i, x, y, z);
  }

  pushPaintedGeo(b, headGeo, (x, y, z) => {
    const blushL = Math.exp(-(((x - 0.46) / 0.14) ** 2 + ((y + 0.085) / 0.088) ** 2 + ((z - 0.28) / 0.14) ** 2));
    const blushR = Math.exp(-(((x + 0.46) / 0.14) ** 2 + ((y + 0.085) / 0.088) ** 2 + ((z - 0.28) / 0.14) ** 2));
    const blush = clamp(Math.max(blushL, blushR), 0, 1);

    const freckle = y > 0.16 ? Math.max(0, Math.sin(x * 32 + z * 28) * Math.cos(x * 20 - z * 38) - 0.54) : 0;

    let base = 0xf7d878;
    if (y < -0.05) base = lerpHex(0xf7d878, 0xfdf0ca, clamp((-y - 0.05) / 0.26, 0, 1));
    else if (y > 0.22 && z < 0.18) base = lerpHex(0xf7d878, 0xe8b24c, clamp((y - 0.22) / 0.24, 0, 0.68));
    if (freckle > 0) base = lerpHex(base, 0xd4942e, freckle * 1.45);

    return blush > 0.02 ? lerpHex(base, 0xf48c82, blush * 0.88) : base;
  }, { matClass: 6, detail: 0 });

  /** @type {Array<[number, number, number]>} */
  const smilePts = [];
  for (let i = -8; i <= 8; i++) {
    const u = i / 8;
    smilePts.push([u * 0.305, -0.086 + u * u * 0.074, 0.568 - u * u * 0.092]);
  }
  pushSweptTube(b, smilePts, (u) => 0.013 * (0.65 + 0.35 * Math.sin(u * Math.PI)), {
    tubularSegs: 32,
    radialSegs: 8,
    color: 0x4e2a14,
    matClass: 2,
    detail: 0,
  });

  // Raised sculpted nostril rims + corner smile dimples
  setMatClass(6); setDetail(0);
  for (const s of [-1, 1]) {
    b.ball(0xf5cf6c, 0.028, 2, s * 0.105, 0.042, 0.548, 1.15, 0.88, 0.92);
    b.torus(0xebbd54, 0.018, 0.006, s * 0.105, 0.041, 0.556, 0.1, s * 0.2, 0, 14);
    b.ball(0x4a2812, 0.014, 1, s * 0.105, 0.040, 0.562);
    b.ball(0xe8b048, 0.018, 1, s * 0.315, -0.012, 0.472, 0.8, 1.1, 0.8);
  }

  // Signature Scallion Garnish Rings perched on brow/temple (matching the reference middle Noodle Newt!)
  setMatClass(7); setDetail(0);
  b.torus(0x349a22, 0.048, 0.016, -0.30, 0.358, 0.08, 0.45, 0.2, -0.35, 18);
  b.torus(0xb8f880, 0.032, 0.010, -0.30, 0.364, 0.08, 0.45, 0.2, -0.35, 16);
  b.torus(0x349a22, 0.040, 0.014, 0.29, 0.342, 0.14, 0.52, -0.2, 0.32, 18);
  b.torus(0xb8f880, 0.026, 0.009, 0.29, 0.348, 0.14, 0.52, -0.2, 0.32, 16);
  setMatClass(-1); setDetail(-1);
}
