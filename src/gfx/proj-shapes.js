// @ts-check
// Bespoke 3D projectile and lobbed munition geometries + per-weapon flight/blast metadata.
// Built once per Projectiles pool and pre-warmed in the scene so zero shaders compile mid-fight.
import { Builder, setMatClass } from './build.js';

/**
 * @param {number} cls
 * @param {(b: Builder) => void} fn
 */
function makeGeo(cls, fn) {
  setMatClass(cls);
  const b = new Builder();
  b.rigid(true);
  b.ao = 0.2;
  fn(b);
  const grp = b.build();
  setMatClass(-1);
  return grp.userData.solid.geometry;
}

export const DIRECT_ARCHS = ['globule', 'orb_core', 'disc_saw', 'dart_fin', 'rocket_stick', 'heavy_slug', 'puff_cluster'];
export const LOB_ARCHS = ['lob_dumpling', 'lob_vessel', 'lob_melon', 'heavy_slug'];

/**
 * Builds the 7 direct-fire and 3 lob 3D munition geometries for either Cozy (`food = true`) or War (`food = false`).
 * Greyscale vertex colours (0.28..1.0) multiply `instanceColor` / `material.color` so shared shapes wear each weapon's palette
 * while preserving multi-part shading, dark seeds/pearls, sticks, and specular highlights.
 * @param {boolean} food
 */
export function buildMunitionGeos(food) {
  if (food) {
    const heavySlug = makeGeo(5, (b) => {
      // Turned baker's rolling-pin / giant pea / cork barrel with pastry rings & walnut end handles
      b.tube(0xebebeb, 0.34, 0.66, 10, 0, 0, 0);
      b.ball(0xf8f8f8, 0.33, 1, 0, 0, 0.26, 1, 1, 0.68);
      b.ball(0xe0e0e0, 0.33, 1, 0, 0, -0.26, 1, 1, 0.68);
      b.torus(0xffffff, 0.35, 0.042, 0, 0, 0.14, 0, 0, 0, 12);
      b.torus(0xffffff, 0.35, 0.042, 0, 0, -0.14, 0, 0, 0, 12);
      b.tube(0x6e543c, 0.12, 1.08, 6, 0, 0, 0);
      b.ball(0x8a6c50, 0.14, 0, 0, 0, 0.54);
      b.ball(0x8a6c50, 0.14, 0, 0, 0, -0.54);
    });
    return {
      // 1. Viscous stretched honey / gravy / syrup bolus with swirled ribbon, glossy window & twin tail beads
      globule: makeGeo(2, (b) => {
        b.ball(0xf2f2f2, 0.39, 1, 0, 0, 0.18, 0.96, 0.92, 1.14);
        b.cone(0xd8d8d8, 0.34, 0.66, 10, 0, 0, -0.18, -Math.PI / 2, 0, 0);
        b.torus(0xffffff, 0.35, 0.048, 0, 0, 0.12, 0.55, 0.35, 0, 12);
        b.ball(0xffffff, 0.2, 0, 0.1, 0.19, 0.25, 0.9, 0.6, 1.2);
        b.ball(0xc8c8c8, 0.15, 0, 0, -0.02, -0.54, 0.92, 0.92, 1.25);
        b.ball(0xa8a8a8, 0.095, 0, 0, -0.04, -0.76);
      }),
      // 2. Boba-studded / solar-swirled / candy sphere with double cream ribbons & glossy tapioca pearls
      orb_core: makeGeo(2, (b) => {
        b.ball(0xededed, 0.4, 1, 0, 0, 0);
        b.torus(0xffffff, 0.42, 0.058, 0, 0, 0, 1.15, 0.35, 0, 14);
        b.torus(0xf6f6f6, 0.41, 0.042, 0, 0, 0, -0.65, 0.85, 0.3, 12);
        b.cone(0xffffff, 0.12, 0.16, 6, 0, 0.4, 0);
        for (const [x, y, z] of [[0.23, 0.2, 0.22], [-0.25, 0.16, 0.2], [0.19, -0.22, 0.23], [-0.21, -0.18, -0.23], [0, 0.28, -0.22], [0.27, -0.04, -0.18], [-0.26, -0.06, 0.16]]) {
          b.ball(0x342a34, 0.115, 0, x, y, z);
        }
      }),
      // 3. Serrated 12-tooth pizza cutter wheel / flaky crescent / cheddar wheel with brass hub
      disc_saw: makeGeo(1, (b) => {
        b.cyl(0xf4f4f4, 0.45, 0.45, 0.085, 14, 0, 0, 0);
        b.torus(0xffffff, 0.38, 0.04, 0, 0.03, 0, Math.PI / 2, 0, 0, 14);
        b.cyl(0x7c7884, 0.18, 0.2, 0.17, 8, 0, 0, 0);
        b.ball(0xffffff, 0.11, 0, 0, 0.09, 0, 1, 0.5, 1);
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          b.cone(0xffffff, 0.078, 0.17, 4, Math.sin(a) * 0.45, 0, Math.cos(a) * 0.45, Math.PI / 2, 0, -a);
        }
      }),
      // 4. Frilled party toothpick / 3-ingredient skewer / icicle spear with ruffled tail frill
      dart_fin: makeGeo(3, (b) => {
        b.tube(0xdcd4c8, 0.06, 0.88, 6, 0, 0, 0.02);
        b.cone(0xffffff, 0.088, 0.32, 6, 0, 0, 0.58, Math.PI / 2, 0, 0);
        b.ball(0xf6f6f6, 0.14, 0, 0, 0, 0.22, 1, 1, 0.82);
        b.cyl(0x888888, 0.13, 0.13, 0.11, 8, 0, 0, 0.03, Math.PI / 2, 0, 0);
        b.ball(0xc4c4c4, 0.13, 0, 0, 0, -0.15, 1, 1, 0.85);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + 0.3;
          b.box(0xffffff, 0.038, 0.24, 0.24, Math.cos(a) * 0.09, Math.sin(a) * 0.09, -0.46, 0.18, 0, a);
        }
      }),
      // 5. Golden corn dog on a stick / dipped pocky / candle rocket with zig-zag mustard drizzle
      rocket_stick: makeGeo(5, (b) => {
        b.tube(0xe6e6e6, 0.22, 0.6, 10, 0, 0, 0.13);
        b.ball(0xf6f6f6, 0.22, 1, 0, 0, 0.42, 1, 1, 0.92);
        b.ball(0xd8d8d8, 0.21, 0, 0, 0, -0.16, 1, 1, 0.72);
        for (let i = -1; i <= 1; i++) {
          b.box(0xffffff, 0.24, 0.065, 0.09, 0, 0.21, 0.14 + i * 0.16, 0, (i % 2 ? 0.52 : -0.52), 0);
        }
        b.torus(0xc4b098, 0.12, 0.035, 0, 0, -0.22, 0, 0, 0, 8);
        b.tube(0x74583c, 0.055, 0.46, 6, 0, 0, -0.42);
      }),
      // 6. Heavy slug / rolling pin / cork / jawbreaker / espresso puck
      heavy_slug: heavySlug,
      // 7. Multi-lobed popped popcorn / fizz / rock-candy cluster with toasted husk core
      puff_cluster: makeGeo(6, (b) => {
        b.ball(0xffffff, 0.28, 0, 0.14, 0.12, 0.11);
        b.ball(0xf2f2f2, 0.27, 0, -0.15, 0.1, 0.08);
        b.ball(0xe4e4e4, 0.25, 0, 0.04, -0.16, 0.1);
        b.ball(0xfafafa, 0.26, 0, -0.03, 0.06, -0.17);
        b.ball(0xebebeb, 0.22, 0, 0.16, -0.06, -0.12);
        b.ball(0xf6f6f6, 0.21, 0, -0.14, -0.1, -0.1);
        b.box(0x6e5236, 0.19, 0.16, 0.19, 0, -0.03, 0, 0.4, 0.5, 0.2);
      }),
      // 8. Lob: woven bamboo steamer basket with 3 pleated bao / dumplings inside
      lob_dumpling: makeGeo(5, (b) => {
        b.cyl(0xb8925e, 0.48, 0.46, 0.24, 12, 0, -0.16, 0);
        b.torus(0x947244, 0.48, 0.045, 0, -0.05, 0, Math.PI / 2, 0, 0, 12);
        b.torus(0x826238, 0.47, 0.04, 0, -0.26, 0, Math.PI / 2, 0, 0, 12);
        b.ball(0xfbf8f2, 0.34, 1, 0, 0.1, 0, 1.1, 0.85, 1.1);
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2 + 0.3;
          b.ball(0xffffff, 0.23, 0, Math.sin(a) * 0.19, 0.18, Math.cos(a) * 0.19, 1, 0.86, 1);
          b.cone(0xf0eadc, 0.08, 0.12, 5, Math.sin(a) * 0.19, 0.36, Math.cos(a) * 0.19);
        }
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          b.box(0xffffff, 0.06, 0.13, 0.28, Math.sin(a) * 0.22, 0.26, Math.cos(a) * 0.22, -0.35, a, 0);
        }
      }),
      // 9. Lob: riveted fondue cauldron / kimchi jar / salsa pot with bubbling cheese & wooden ladle
      lob_vessel: makeGeo(2, (b) => {
        b.cyl(0x88644c, 0.43, 0.33, 0.5, 12, 0, -0.07, 0);
        b.torus(0x644834, 0.43, 0.058, 0, 0.17, 0, Math.PI / 2, 0, 0, 12);
        b.torus(0x644834, 0.36, 0.038, 0, -0.18, 0, Math.PI / 2, 0, 0, 10);
        b.torus(0x583e2c, 0.11, 0.035, 0.45, 0.04, 0, 0, Math.PI / 2, 0, 8);
        b.torus(0x583e2c, 0.11, 0.035, -0.45, 0.04, 0, 0, Math.PI / 2, 0, 8);
        b.ball(0xffffff, 0.36, 1, 0, 0.2, 0, 1.06, 0.65, 1.06);
        for (const [x, y, z, r] of [[0.15, 0.36, 0.09, 0.15], [-0.15, 0.33, -0.1, 0.13], [0.02, 0.38, -0.14, 0.11], [-0.1, 0.31, 0.16, 0.1]]) {
          b.ball(0xffffff, r, 0, x, y, z);
        }
        b.cyl(0x6e5038, 0.038, 0.048, 0.52, 6, 0.18, 0.42, -0.12, 0.38, 0, -0.45);
      }),
      // 10. Lob: multi-ribbed striped watermelon / berry bomb / sourdough siege loaf with curled vine stem
      lob_melon: makeGeo(7, (b) => {
        b.ball(0xebebeb, 0.46, 1, 0, 0, 0, 0.96, 0.92, 1.2);
        for (let i = 0; i < 3; i++) {
          b.torus(0x445a3c, 0.455, 0.044, 0, 0, 0, 0, Math.PI / 2, (i / 3) * Math.PI, 14);
        }
        b.ball(0xffffff, 0.14, 0, 0, 0, 0.5, 1, 1, 0.5);
        b.cyl(0x645034, 0.045, 0.028, 0.24, 6, 0, 0.08, -0.56, -1.15, 0, 0.35);
        b.box(0x587844, 0.18, 0.035, 0.11, 0.08, 0.14, -0.58, 0.3, 0.4, 0.5);
      }),
    };
  }

  // War / Horror layer ordnance shapes
  const warSlug = makeGeo(1, (b) => {
    b.tube(0x9298a4, 0.28, 0.58, 10, 0, 0, -0.08);
    b.cone(0xffffff, 0.28, 0.46, 10, 0, 0, 0.44, Math.PI / 2, 0, 0);
    b.cone(0xffffff, 0.11, 0.18, 6, 0, 0, 0.68, Math.PI / 2, 0, 0);
    b.torus(0xd8be82, 0.295, 0.044, 0, 0, 0.08, 0, 0, 0, 10);
    b.torus(0xd8be82, 0.295, 0.044, 0, 0, -0.22, 0, 0, 0, 10);
    b.torus(0x5a606c, 0.24, 0.04, 0, 0, -0.38, 0, 0, 0, 8);
  });
  return {
    globule: makeGeo(2, (b) => {
      b.ball(0xffffff, 0.33, 1, 0, 0, 0.14, 0.86, 0.86, 1.36);
      b.torus(0xe6e8f2, 0.31, 0.045, 0, 0, 0.1, 0.6, 0.4, 0, 10);
      b.box(0xb4bac8, 0.64, 0.055, 0.54, 0, 0, -0.08, 0, 0, 0.42);
      b.box(0xb4bac8, 0.055, 0.64, 0.54, 0, 0, -0.08, 0, 0, 0.42);
      b.torus(0xdce0ec, 0.24, 0.045, 0, 0, -0.34, 0, 0, 0, 8);
      b.ball(0xffffff, 0.14, 0, 0, 0, -0.54);
    }),
    orb_core: makeGeo(1, (b) => {
      b.ball(0xffffff, 0.31, 1, 0, 0, 0);
      b.torus(0xa2a8b8, 0.45, 0.048, 0, 0, 0, Math.PI / 2, 0.35, 0, 12);
      b.torus(0xc8cedc, 0.45, 0.044, 0, 0, 0, 0.35, 0, Math.PI / 2, 12);
      b.torus(0xe8ecf6, 0.43, 0.038, 0, 0, 0, -0.55, 0.65, 0.4, 12);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        b.ball(0xffffff, 0.085, 0, Math.sin(a) * 0.45, 0, Math.cos(a) * 0.45);
      }
    }),
    disc_saw: makeGeo(1, (b) => {
      b.cyl(0x9ea4b2, 0.38, 0.38, 0.08, 12, 0, 0, 0);
      b.torus(0xd8dee8, 0.37, 0.042, 0, 0, 0, Math.PI / 2, 0, 0, 12);
      b.cyl(0xffffff, 0.17, 0.17, 0.16, 8, 0, 0, 0);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        b.box(0xffffff, 0.13, 0.055, 0.34, Math.sin(a) * 0.44, 0, Math.cos(a) * 0.44, 0, a + 0.62, 0);
      }
    }),
    dart_fin: makeGeo(1, (b) => {
      b.tube(0xd8dce6, 0.062, 0.84, 6, 0, 0, 0.02);
      b.cone(0xffffff, 0.095, 0.38, 6, 0, 0, 0.58, Math.PI / 2, 0, 0);
      b.torus(0x707684, 0.13, 0.042, 0, 0, 0.12, 0, 0, 0, 8);
      b.torus(0x9096a4, 0.11, 0.036, 0, 0, -0.08, 0, 0, 0, 8);
      b.box(0xa8aeb8, 0.46, 0.04, 0.26, 0, 0, -0.38);
      b.box(0xa8aeb8, 0.04, 0.46, 0.26, 0, 0, -0.38);
    }),
    rocket_stick: makeGeo(1, (b) => {
      b.tube(0xb0b6c4, 0.19, 0.64, 10, 0, 0, 0.03);
      b.cone(0xffffff, 0.19, 0.36, 10, 0, 0, 0.52, Math.PI / 2, 0, 0);
      b.torus(0xd8be82, 0.195, 0.034, 0, 0, 0.24, 0, 0, 0, 10);
      b.box(0xd0d6e2, 0.34, 0.038, 0.14, 0, 0, 0.22);
      b.box(0x707684, 0.56, 0.045, 0.26, 0, 0, -0.26);
      b.box(0x707684, 0.045, 0.56, 0.26, 0, 0, -0.26);
      b.cyl(0x4c505a, 0.13, 0.17, 0.14, 8, 0, 0, -0.35, Math.PI / 2, 0, 0);
      b.ball(0xffffff, 0.13, 0, 0, 0, -0.4);
    }),
    heavy_slug: warSlug,
    puff_cluster: makeGeo(1, (b) => {
      b.box(0xffffff, 0.44, 0.44, 0.44, 0, 0, 0, 0.5, 0.4, 0.2);
      b.box(0xb4bac8, 0.56, 0.24, 0.24, 0, 0, 0, -0.4, 0.7, 0.5);
      b.box(0xd8dce6, 0.24, 0.56, 0.24, 0, 0, 0, 0.3, -0.5, 0.6);
      b.box(0x8c92a0, 0.24, 0.24, 0.56, 0, 0, 0, 0.6, 0.2, -0.4);
    }),
    lob_dumpling: makeGeo(1, (b) => {
      b.ball(0x989eaa, 0.4, 1, 0, 0.05, 0, 0.92, 1.2, 0.92);
      b.cone(0xffffff, 0.12, 0.22, 6, 0, 0.52, 0);
      b.torus(0xffffff, 0.395, 0.048, 0, 0.14, 0, Math.PI / 2, 0, 0, 12);
      b.torus(0xc8be96, 0.38, 0.04, 0, -0.04, 0, Math.PI / 2, 0, 0, 12);
      b.cyl(0x606672, 0.1, 0.12, 0.34, 6, 0, -0.36, 0);
      for (let i = 0; i < 3; i++) {
        b.box(0x686e7a, 0.66, 0.24, 0.045, 0, -0.42, 0, 0, (i / 3) * Math.PI, 0);
      }
    }),
    lob_vessel: makeGeo(1, (b) => {
      b.cyl(0x727884, 0.37, 0.37, 0.64, 12, 0, 0, 0);
      b.torus(0x4a4e58, 0.39, 0.05, 0, 0.24, 0, Math.PI / 2, 0, 0, 12);
      b.torus(0x4a4e58, 0.39, 0.05, 0, -0.24, 0, Math.PI / 2, 0, 0, 12);
      b.cyl(0xffffff, 0.32, 0.32, 0.26, 10, 0, 0, 0);
      b.box(0x525864, 0.82, 0.58, 0.06, 0, 0, 0);
      b.cyl(0xd8dce6, 0.12, 0.12, 0.14, 6, 0, 0.36, 0);
    }),
    lob_melon: makeGeo(1, (b) => {
      b.tube(0x888e9a, 0.38, 0.6, 12, 0, 0, -0.1);
      b.cone(0xd8dce6, 0.38, 0.5, 12, 0, 0, 0.45, Math.PI / 2, 0, 0);
      b.cone(0xffffff, 0.13, 0.2, 6, 0, 0, 0.72, Math.PI / 2, 0, 0);
      b.torus(0xffffff, 0.395, 0.048, 0, 0, 0.12, 0, 0, 0, 12);
      b.torus(0xc8a868, 0.395, 0.045, 0, 0, -0.14, 0, 0, 0, 12);
      b.torus(0xc8a868, 0.39, 0.042, 0, 0, -0.3, 0, 0, 0, 12);
    }),
  };
}

/**
 * Per-weapon & back-unit munition metadata:
 *   arch:   direct-fire 3D archetype
 *   lob:    lobbed 3D archetype
 *   spin:   'none' | 'roll' (axial Z) | 'flat' (frisbee Y) | 'tumble' | 'cross' (sideways rolling-pin X)
 *   streak: Cozy ribbon colour (replaces generic 0xffffff)
 *   prof:   explosion material profile ('honey' | 'cryo' | 'void' | 'sauce' | 'flour' | 'acid' | 'festive') or [cozy, war]
 * @type {Record<string, { arch?: string, lob?: string, spin?: string, streak?: number, prof?: string | [string, string] }>}
 */
export const PROJ_ARCH = {
  // Viscous drops & plasma
  w_plasma:   { arch: 'globule', spin: 'none', streak: 0xffb624, prof: 'honey' },
  w_gravy:    { arch: 'globule', lob: 'lob_vessel', spin: 'none', streak: 0xb87e42, prof: ['sauce', 'cryo'] },
  w_syrup:    { arch: 'globule', spin: 'none', streak: 0xc8782a, prof: 'honey' },
  w_sour:     { arch: 'globule', spin: 'none', streak: 0xfff09a, prof: 'acid' },
  w_curry:    { arch: 'globule', lob: 'lob_vessel', spin: 'none', streak: 0xf2b028, prof: 'sauce' },
  w_flame:    { arch: 'globule', spin: 'none', streak: 0xe8482c, prof: 'sauce' },
  w_fondue:   { arch: 'globule', lob: 'lob_vessel', spin: 'none', streak: 0xffcf40, prof: 'honey' },

  // Boba / Solar / Candy / Singularity orbs
  w_taro:     { arch: 'orb_core', spin: 'tumble', streak: 0xd09eff, prof: 'void' },
  w_custard:  { arch: 'orb_core', spin: 'roll', streak: 0xffe478, prof: 'honey' },
  w_taffy:    { arch: 'orb_core', spin: 'tumble', streak: 0xff94c8, prof: 'festive' },
  w_gumball:  { arch: 'orb_core', spin: 'tumble', streak: 0xff8ab8, prof: 'festive' },
  w_pinball:  { arch: 'orb_core', spin: 'tumble', streak: 0xe4eef8 },
  w_vortex:   { arch: 'orb_core', lob: 'lob_melon', spin: 'tumble', streak: 0xc48aff, prof: 'void' },

  // Spinning discs, cutters & boomerangs
  w_cutter:   { arch: 'disc_saw', spin: 'flat', streak: 0xf2d898, prof: 'sauce' },
  w_boomer:   { arch: 'disc_saw', spin: 'flat', streak: 0xf5c878 },
  w_grater:   { arch: 'disc_saw', spin: 'flat', streak: 0xffe082 },
  w_cracker:  { arch: 'disc_saw', spin: 'flat', streak: 0xf2d498, prof: 'flour' },

  // Darts, skewers, needles & rail spikes
  w_needle:   { arch: 'dart_fin', spin: 'roll', streak: 0xf6dca0 },
  w_skewer:   { arch: 'dart_fin', spin: 'roll', streak: 0xe8c890 },
  w_iceberg:  { arch: 'dart_fin', spin: 'roll', streak: 0xc8f2ff, prof: 'cryo' },
  w_gauss:    { arch: 'dart_fin', spin: 'roll', streak: 0xd88848 },
  w_omakase:  { arch: 'dart_fin', spin: 'none', streak: 0xff9c80 },
  w_fortune:  { arch: 'dart_fin', spin: 'roll', streak: 0xf2cf82 },
  w_rail:     { arch: 'heavy_slug', spin: 'roll', streak: 0xc89a68, prof: 'flour' },
  w_pop:      { arch: 'puff_cluster', spin: 'tumble', streak: 0xc8f4ff },

  // Rockets, sticks & torpedoes
  w_rocket:   { arch: 'rocket_stick', spin: 'roll', streak: 0xf2b868, prof: 'festive' },
  w_pocky:    { arch: 'rocket_stick', spin: 'roll', streak: 0xff9ec4 },
  w_torpedo:  { arch: 'rocket_stick', spin: 'roll', streak: 0xe8b468, prof: 'sauce' },
  w_micro:    { arch: 'rocket_stick', spin: 'roll', streak: 0xff9ad0, prof: 'festive' },
  w_hive:     { arch: 'rocket_stick', spin: 'roll', streak: 0xffd868, prof: 'festive' },

  // Heavy slugs, peas, corks & rolling pins
  w_cannon:   { arch: 'heavy_slug', spin: 'cross', streak: 0xfff4dc, prof: 'flour' },
  w_bunker:   { arch: 'heavy_slug', lob: 'heavy_slug', spin: 'roll', streak: 0x8ae0ff, prof: 'flour' },
  w_magnum:   { arch: 'heavy_slug', spin: 'roll', streak: 0xc89868, prof: 'flour' },
  w_burst:    { arch: 'heavy_slug', spin: 'roll', streak: 0xdce6f5 },
  w_auto:     { arch: 'heavy_slug', spin: 'tumble', streak: 0x8a6448 },
  w_pea:      { arch: 'heavy_slug', spin: 'roll', streak: 0x9ce066 },
  w_chain:    { arch: 'heavy_slug', spin: 'tumble', streak: 0xffd84a },
  w_canister: { arch: 'heavy_slug', lob: 'lob_dumpling', spin: 'roll', streak: 0xd8b894, prof: 'flour' },

  // Popped / fizz / crystal clusters
  w_flak:     { arch: 'puff_cluster', spin: 'tumble', streak: 0xfff4cc, prof: 'flour' },
  w_kernel:   { arch: 'puff_cluster', spin: 'tumble', streak: 0xffe48e, prof: 'flour' },
  w_popcandy: { arch: 'puff_cluster', lob: 'lob_dumpling', spin: 'tumble', streak: 0xff9ad0, prof: 'festive' },
  w_fizz:     { arch: 'puff_cluster', spin: 'tumble', streak: 0xd4f6ff },
  w_chili:    { arch: 'puff_cluster', lob: 'lob_vessel', spin: 'tumble', streak: 0xf25838, prof: 'sauce' },
  w_wok:      { arch: 'puff_cluster', spin: 'tumble', streak: 0xffb860, prof: 'sauce' },
  w_gelato:   { arch: 'puff_cluster', spin: 'tumble', streak: 0xcff6ff, prof: 'cryo' },
  w_torch:    { arch: 'puff_cluster', spin: 'tumble', streak: 0xffcf70, prof: 'honey' },

  // Dedicated Lobs
  w_grenade:  { arch: 'globule', lob: 'lob_dumpling', spin: 'tumble', streak: 0xfbf0dc, prof: 'flour' },
  w_egg:      { arch: 'orb_core', lob: 'lob_dumpling', spin: 'tumble', streak: 0xffe268, prof: 'sauce' },
  w_dimsum:   { arch: 'heavy_slug', lob: 'lob_dumpling', spin: 'tumble', streak: 0xf6e6c8, prof: 'flour' },
  w_salsa:    { arch: 'globule', lob: 'lob_vessel', spin: 'tumble', streak: 0xe85034, prof: 'sauce' },
  w_kimchi:   { arch: 'globule', lob: 'lob_vessel', spin: 'tumble', streak: 0xf26430, prof: 'acid' },
  w_meatball: { arch: 'orb_core', lob: 'lob_vessel', spin: 'tumble', streak: 0xe05238, prof: 'sauce' },
  w_melon:    { arch: 'orb_core', lob: 'lob_melon', spin: 'tumble', streak: 0xff5a78, prof: 'sauce' },
  w_siegegun: { arch: 'heavy_slug', lob: 'lob_melon', spin: 'roll', streak: 0xe6c08c, prof: 'flour' },

  // Exotic spatial weapons
  w_clacker:   { arch: 'orb_core', spin: 'tumble', streak: 0xf6dc96, prof: 'sauce' },
  w_onionring: { arch: 'disc_saw', lob: 'lob_dumpling', spin: 'flat', streak: 0xf5c862, prof: 'flour' },
  w_yoyo:      { arch: 'disc_saw', spin: 'flat', streak: 0xff8ac4, prof: 'festive' },
  w_snowball:  { arch: 'orb_core', spin: 'roll', streak: 0xdff8ff, prof: 'cryo' },
  w_puck:      { arch: 'disc_saw', spin: 'flat', streak: 0xf5d484, prof: 'flour' },
  w_tripwire:  { arch: 'globule', lob: 'lob_vessel', spin: 'tumble', streak: 0xffcf48, prof: 'honey' },
  w_kettle:    { arch: 'rocket_stick', spin: 'roll', streak: 0xdff6ff, prof: 'cryo' },
  w_ribbon:    { arch: 'dart_fin', spin: 'roll', streak: 0xffd888, prof: 'flour' },
  w_mole:      { arch: 'heavy_slug', spin: 'roll', streak: 0xc89658, prof: 'flour' },

  // Back-unit ordnance
  b_missile:   { arch: 'rocket_stick', spin: 'roll', streak: 0xff9ad0, prof: 'festive' },
  b_swarm:     { arch: 'rocket_stick', spin: 'roll', streak: 0xffd868, prof: 'festive' },
  b_mortar:    { arch: 'globule', lob: 'lob_vessel', spin: 'tumble', streak: 0xffcf48, prof: 'honey' },
  b_arty:      { arch: 'heavy_slug', lob: 'lob_melon', spin: 'tumble', streak: 0xf6e6d0, prof: 'flour' },
  b_cryobomb:  { arch: 'orb_core', lob: 'lob_vessel', spin: 'tumble', streak: 0xa8f0ff, prof: 'cryo' },
  b_drone:     { arch: 'heavy_slug', spin: 'roll', streak: 0xffe07a },
  b_gatturret: { arch: 'heavy_slug', spin: 'roll', streak: 0xffc858 },
  b_income:    { arch: 'disc_saw', spin: 'flat', streak: 0xffdf58, prof: 'festive' },
};

/**
 * Resolves the explosion profile string for a given weapon/back `style` and layer (`horror`).
 * @param {string | undefined} style
 * @param {boolean} horror
 */
export function explosionProfile(style, horror) {
  const e = style ? PROJ_ARCH[style] : null;
  if (!e || !e.prof) return undefined;
  return Array.isArray(e.prof) ? (horror ? e.prof[1] : e.prof[0]) : e.prof;
}
