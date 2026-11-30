// @ts-check
// Formations: what a squad built from a template (src/data/squads.js) does once it is on the field.
//   shape       every member has a slot behind a moving anchor that faces the squad's target. The anchor walks in at the
//               formation's own pace, stops at its range, gives ground when pressed and waits for stragglers, so the line
//               re-forms after a charge, closes up when a member falls and turns as one.
//   wall        adjacent plate-bearers link: a straight shot from the front stops on the line between them (wallHit, asked
//               by combat.js and Battle.hitscan). A locked wall is braced (a dash stops on it); on the move, turning, opening
//               for a volley or just after a bash it is not, and a dash knocks a bearer out of line.
//   leader      flagged. When it falls the squad is `broken` for a while: no slots, no turn-taking, everyone staggers.
//   synergy     a support's beam to what it helps (cut by line of sight), a member on overwatch that answers a dash or a
//               special, guards that stand in the line of fire, a slow field laid under a squad-mate's siege mark.
//   chargers    one lane at a time across the whole field (a formed pack runs them in order).
// Everything is decided on the squad timer (tactics.js) or a slower one; per frame it only places a few pooled meshes
// and, while the player is dashing, checks contact with plate-bearers. Nothing is built after set-up.
//
// Seams with the other combat workstreams:
//   cmb-armour  reads e.braced, e.linkN, e.isLead; sets e.guardDownT (a broken guard drops that bearer's links) and honours
//               e.plateOffT (front plate off until that time) and tactics.intake(e, d, info) in Enemy.takeDamage.
//   cmb-roles   reads e.slot.role / e.squad.tpl, calls tactics.post / behindWall / mayAct / onSiege / screenPoint; sets
//               e.deployed while a siege unit is planted (it is then left where it stands).
import * as THREE from 'three';
import { Theme } from '../core/theme.js';
import { DEBUG } from '../core/report.js';
import { angDiff, clamp, damp, rand } from '../core/util.js';
import { Builder, toonMat, SHARED_GLOW } from '../gfx/build.js';
import { warSurface } from '../mech/warsurf.js';
import { control } from './control.js';
import { mvKit } from './moves.js';
import { tele } from './telegraph.js';
import { TOUGH, ARMOUR } from '../data/tough.js';
import { attachMid } from './miniboss.js';
import { bossFight } from './bosskit.js';
import { SQUADS, FORM, slotIndex, fitKinds, bestFit, allowedFor, teachOf } from '../data/squads.js';

const hyp = Math.hypot, P = (pair) => pair[Theme.idx ? 1 : 0];
const _p = { x: 0, z: 0 }, _q = { x: 0, z: 0 }, _v = new THREE.Vector3(), _v2 = new THREE.Vector3();
const _qw = new THREE.Quaternion(), _eu = new THREE.Euler(0, 0, 0, 'YXZ');
const SEEN = new Set(); // formations already explained this session (the mission that teaches one always explains it)
const BY_LAT = (a, b) => a.slot.lat - b.slot.lat;
const typeOf = (m) => (m.def.elite ? 'x_' : '') + m.type;
const up = (m) => m.alive && m.state === 'fight' && !(m.stunT > 0);
const TPL_STD = { line: 0, cell: 1, hunters: 2, battery: 3, nest: 4, crossfire: 4, wall: 5, pack: 5 };
const STD_META = [
  { col: [0xe8a018, 0xffc830], title: ['Bell Captain', 'SIGNAL STANDARD'], cast: ['More helpers, please!', 'CALLING ESCORTS'], enrage: ['All hands to the table!', 'OVERDRIVE // SQUAD DROP'] },
  { col: [0x1ea87a, 0x3aff8a], title: ['Tea Master', 'TRIAGE STANDARD'], cast: ['Warm tea coming round!', 'MENDING PULSE'], enrage: ['Second helpings for all!', 'OVERDRIVE // MASS MEND'] },
  { col: [0x9a4ad8, 0xd84aff], title: ['Taffy Boss', 'LOCKDOWN STANDARD'], cast: ['Mind your step!', 'DEPLOYING SNARES'], enrage: ['Nobody leaves early!', 'OVERDRIVE // SNARE RING'] },
  { col: [0xd85028, 0xff5a24], title: ['Head Roaster', 'ORDNANCE STANDARD'], cast: ['Hot pans overhead!', 'CALLING BARRAGE'], enrage: ['Everything off the stove!', 'OVERDRIVE // SWATH SALVO'] },
  { col: [0x2298d8, 0x2ee6ff], title: ['Torch Bearer', 'PRISM STANDARD'], cast: ['Watch the gleam!', 'BANNER BEAM'], enrage: ['Turn up the lamps!', 'OVERDRIVE // PRISM CROSS'] },
  { col: [0xd83a68, 0xff3ad0], title: ['Head Waiter', 'AEGIS STANDARD'], cast: ['Lids up, step in!', 'AEGIS RALLY'], enrage: ['Hold the table!', 'OVERDRIVE // PHALANX SURGE'] },
];

// What kind of place this is, for choosing a formation: 'interior' | 'corridor' | 'high' | 'open' | 'mixed'. Not for per-frame use.
export function placeAt(g, x, z) {
  const W = g.world, S = g.structs;
  try { if (S && S.buildingAt && S.buildingAt(x, z, 0)) return 'interior'; } catch (e) { /* no buildings here */ }
  const run = (sx, sz) => { let d = W.rayHit(x, z, sx, sz, 16); for (let u = 2; u < d; u += 2) if (!W.inside(x + sx * u, z + sz * u)) { d = u; break; } return d; };
  let lo = 1e9, hi = 0;
  for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 4, sx = Math.sin(a), sz = Math.cos(a), len = run(sx, sz) + run(-sx, -sz); if (len < lo) lo = len; if (len > hi) hi = len; }
  if (lo < 11 && hi > 19) return 'corridor';
  if (S && S.decks) for (const d of S.decks) if (!d.dead && d.ramps && d.ramps.length && d.y > 0.8 && hyp(d.x - x, d.z - z) < 22) return 'high';
  return lo > 17 ? 'open' : 'mixed';
}

export class Formations {
  /** @type {any} */ mats;
  /** @type {any} */ geo;
  /** @type {any} */ bars;
  /** @type {any[]} */ flags;
  /** @type {any} */ stdMat;
  /** @type {THREE.BufferGeometry[]} */ stdGeos;
  /** @type {number} */ flagCol;
  /** @type {boolean} */ war;
  /** @type {number} */ _stdSeq;
  /** @type {number[]} */ _recentStd;
  /** @type {any} */ dbg;
  /** @type {number} */ dbgT;
  constructor(tactics) {
    this.T = tactics; this.g = tactics.g;
    this.allowed = allowedFor(this.g.mission && this.g.mission.id); this.teach = teachOf(this.g.mission && this.g.mission.id);
    this.hit = { t: 0, e: null }; this.rows = []; this.rowN = 0;
    this.chT = 0.3; this.chNext = 0; this.chPick = null; this.chAt = 0; this.dashWas = false; this.specWas = 0; this.sayAt = {};
    this._stdSeq = 0; this._recentStd = [];
    this.stats = { met: {}, locks: 0, pushes: 0, opens: 0, broken: 0, reformed: 0, blocked: 0, dashOut: 0, braceStop: 0, bash: 0, watch: 0, combo: 0, linkCut: 0, hops: 0, charges: 0, orders: 0 };
    this._front = []; this._ranged = []; this._siege = []; this._support = []; this._row = [];
    this._build();
  }

  // ---------------------------------------------------------------- pooled visuals (made here, so the warm-up compiles them)
  _buildStandard(war) {
    const H = Math.PI / 2, mat = (this.stdMat = toonMat());
    mat.userData.char.value = 0.5;
    mat.userData.dmgColor.value.set(war ? 0x100e12 : 0x6a3a22);
    mat.userData.rim.value = war ? 1.5 : 0.44;
    mat.userData.rimColor.value.set(war ? 0xff78dc : 0xfff4dc);
    warSurface(mat, war, 19, true);
    this.stdGeos = [];
    const remember = (g) => { for (const k of ['solid', 'glow']) if (g.userData[k]) this.stdGeos.push(g.userData[k].geometry); return g; };
    const finish = (b) => remember(b.build(mat, { glowMat: SHARED_GLOW }));
    const clonePart = (tpl) => {
      const g = new THREE.Group();
      if (tpl.userData.solid) { const m = new THREE.Mesh(tpl.userData.solid.geometry, mat); m.castShadow = true; m.receiveShadow = true; g.add(m); }
      if (tpl.userData.glow) { const m = new THREE.Mesh(tpl.userData.glow.geometry, SHARED_GLOW); g.add(m); }
      return g;
    };

    const hb = new Builder(); hb.rigid(true);
    /** @type {Array<{ cg: any, pg: any, sg: any, pPos: [number, number, number], sPos?: [number, number, number], sAxis?: 'y' | 'z' }>} */
    const variants = [];

    if (!war) {
      // Cozy Market dorsal saddle: woven wicker basket pack, rolled cream-and-berry picnic blanket, knitted shawl pads & oak staff
      const wood = 0x7a4a28, wicker = 0xc4884c, cream = 0xfff6e6, berry = 0xe05260, gold = 0xffd85a;
      hb.cbox(wicker, 0.74, 0.52, 0.3, 0, -0.06, -0.15, 0.08);
      hb.box(wood, 0.78, 0.07, 0.32, 0, 0.14, -0.15);
      hb.box(wood, 0.78, 0.07, 0.32, 0, -0.22, -0.15);
      // Plump rolled picnic blanket strapped across the top of the basket
      hb.axle(cream, 0.13, 0.74, 10, 0, 0.25, -0.26);
      hb.axle(berry, 0.136, 0.12, 10, -0.2, 0.25, -0.26);
      hb.axle(berry, 0.136, 0.12, 10, 0.2, 0.25, -0.26);
      hb.cbox(gold, 0.14, 0.14, 0.06, 0, -0.04, -0.31, 0.03);
      hb.sym((s) => {
        // Soft quilted capelet shoulder straps + scalloped shawl pads with yarn pom-poms
        hb.cbox(cream, 0.18, 0.1, 0.6, s * 0.43, 0.16, 0.18, 0.04, 0.1, 0, s * -0.08);
        hb.box(berry, 0.09, 0.11, 0.56, s * 0.43, 0.17, 0.18, 0.1, 0, s * -0.08);
        hb.cbox(berry, 0.38, 0.12, 0.38, s * 0.56, 0.2, 0.38, 0.06, 0, 0, s * -0.16);
        hb.cbox(cream, 0.42, 0.07, 0.42, s * 0.56, 0.17, 0.38, 0.04, 0, 0, s * -0.16);
        for (const k of [-0.11, 0, 0.11]) hb.ball(k ? cream : gold, 0.052, 0, s * 0.75, 0.14, 0.38 + k);
        // Little bamboo festival side-reed with wooden bead
        hb.cyl(0x9a6438, 0.028, 0.036, 0.78, 6, s * 0.28, 0.5, -0.19, -0.08, 0, s * -0.24);
        hb.ball(s > 0 ? gold : berry, 0.072, 1, s * 0.38, 0.88, -0.22);
      });
      hb.cyl(gold, 0.1, 0.13, 0.24, 8, 0, 0.2, -0.2);
      hb.cyl(wood, 0.056, 0.07, 1.56, 8, 0, 0.94, -0.2);
      for (const y of [0.48, 0.96, 1.44]) hb.torus(cream, 0.072, 0.022, 0, y, -0.2, H, 0, 0, 8);

      // Helper for the turned honey-oak inner mast common to all 5 cozy banners
      const oakPole = (cb, topY = 1.48) => {
        cb.cyl(wood, 0.052, 0.058, topY + 1.12, 8, 0, (topY - 1.12) / 2, 0);
        cb.torus(gold, 0.072, 0.022, 0, -0.42, 0, H, 0, 0, 8);
      };

      // ---- Cozy Variant 0: Bakery Café Tavern Sign + Steaming Cocoa Mug + Swinging Honey-Pot Lantern ----
      {
        const cb = new Builder(), pb = new Builder(); cb.rigid(true); pb.rigid(true);
        oakPole(cb, 1.46);
        cb.axle(wood, 0.052, 1.66, 8, 0, 1.32, 0);
        cb.sym((s) => {
          cb.ball(gold, 0.095, 1, s * 0.86, 1.32, 0);
          cb.torus(wood, 0.15, 0.024, s * 0.2, 1.18, 0, 0, 0, 0, 8);
        });
        // Steaming ceramic cocoa/coffee mug topper
        cb.cyl(cream, 0.22, 0.18, 0.06, 10, 0, 1.48, 0);
        cb.cyl(berry, 0.17, 0.14, 0.28, 10, 0, 1.64, 0);
        cb.cyl(0x6b3a20, 0.15, 0.15, 0.04, 10, 0, 1.77, 0);
        cb.torus(cream, 0.09, 0.024, 0.18, 1.64, 0, 0, 0, 0, 8);
        cb.ball(0xffffff, 0.075, 1, -0.04, 1.9, 0.02);
        cb.ball(0xffffff, 0.06, 1, 0.05, 2.03, -0.02);
        // Quilted apron-scalloped berry & cream gingham banner + golden croissant/pretzel medallion
        cb.cbox(cream, 1.12, 1.14, 0.1, 0, 0.68, 0, 0.05);
        cb.cbox(berry, 0.94, 0.96, 0.125, 0, 0.68, 0, 0.04);
        for (let i = -2; i <= 2; i++) {
          cb.box(i % 2 ? cream : 0xf49aa2, 0.18, 0.11, 0.132, i * 0.18, 1.12, 0);
          cb.ball(i % 2 ? cream : berry, 0.13, 1, i * 0.21, 0.12, 0, 1, 0.95, 0.45);
        }
        for (const x of [-0.36, 0, 0.36]) cb.ball(gold, 0.068, 0, x, -0.02, 0);
        for (const fz of [0.075, -0.075]) {
          cb.cyl(cream, 0.27, 0.27, 0.03, 12, 0, 0.66, fz, H);
          cb.torus(0xd9923b, 0.16, 0.058, 0, 0.68, fz * 1.18, 0, 0, 0.4, 10);
          cb.ball(gold, 0.065, 0, 0, 0.66, fz * 1.25);
        }
        // Swinging glowing honey-pot lantern
        pb.cyl(wood, 0.018, 0.018, 0.14, 5, 0, -0.06, 0);
        pb.cyl(wood, 0.12, 0.13, 0.07, 8, 0, -0.15, 0);
        pb.gball(0xffc84a, 2.1, 0.15, 1, 0, -0.29, 0, 1.05, 1.15, 1.05);
        pb.torus(berry, 0.12, 0.022, 0, -0.2, 0, H, 0, 0, 8);
        pb.cyl(wood, 0.1, 0.08, 0.06, 8, 0, -0.43, 0);
        variants.push({ cg: finish(cb), pg: finish(pb), sg: null, pPos: [0.74, 1.28, 0] });
      }

      // ---- Cozy Variant 1: Afternoon Tea Swallowtail + Plump Porcelain Teapot + Paper Berry Lantern ----
      {
        const cb = new Builder(), pb = new Builder(); cb.rigid(true); pb.rigid(true);
        const teaBlue = 0x58a8c8, rose = 0xe86b84;
        oakPole(cb, 1.45);
        cb.axle(0xb87c44, 0.048, 1.56, 8, 0, 1.3, 0);
        cb.torus(0xb87c44, 0.42, 0.03, 0, 1.28, 0, 0, 0, 0, 12);
        cb.sym((s) => cb.ball(gold, 0.088, 1, s * 0.81, 1.3, 0));
        // Plump robin's-egg porcelain teapot finial
        cb.cyl(cream, 0.16, 0.2, 0.06, 10, 0, 1.46, 0);
        cb.ball(0x6fc4e0, 0.24, 2, 0, 1.66, 0, 1.08, 0.9, 1.02);
        cb.cyl(cream, 0.13, 0.15, 0.05, 10, 0, 1.86, 0);
        cb.ball(gold, 0.055, 0, 0, 1.93, 0);
        cb.cyl(0x6fc4e0, 0.038, 0.068, 0.26, 6, 0.24, 1.71, 0, 0, 0, -0.92);
        cb.torus(cream, 0.1, 0.025, -0.2, 1.68, 0, 0, 0, 0, 8);
        // Swallowtail V-notched pastel blue & cream banner with doily teacup emblem
        cb.cbox(cream, 1.08, 0.88, 0.1, 0, 0.8, 0, 0.04);
        cb.cbox(teaBlue, 0.92, 0.76, 0.125, 0, 0.82, 0, 0.03);
        cb.sym((s) => {
          cb.tbox(cream, 0.48, 0.48, 0.1, 0.45, 0.9, s * 0.28, 0.18, 0, 0, 0, s * -0.06);
          cb.tbox(rose, 0.36, 0.42, 0.125, 0.45, 0.9, s * 0.28, 0.2, 0, 0, 0, s * -0.06);
          cb.ball(gold, 0.062, 0, s * 0.31, -0.08, 0);
        });
        for (const fz of [0.074, -0.074]) {
          cb.cyl(0xffffff, 0.26, 0.26, 0.028, 12, 0, 0.78, fz, H);
          cb.cbox(rose, 0.24, 0.16, 0.04, 0, 0.78, fz * 1.24, 0.03);
          cb.box(gold, 0.32, 0.04, 0.04, 0, 0.68, fz * 1.24);
        }
        // Swinging round rose-peach paper festival lantern
        pb.cyl(gold, 0.016, 0.016, 0.14, 5, 0, -0.06, 0);
        pb.cyl(wood, 0.09, 0.09, 0.05, 8, 0, -0.14, 0);
        pb.gball(0xffa8b8, 2.0, 0.165, 2, 0, -0.3, 0, 1, 1.12, 1);
        pb.torus(gold, 0.162, 0.018, 0, -0.3, 0, H, 0, 0, 10);
        pb.cyl(wood, 0.08, 0.08, 0.05, 8, 0, -0.46, 0);
        pb.cone(rose, 0.05, 0.14, 6, 0, -0.55, 0, Math.PI);
        variants.push({ cg: finish(cb), pg: finish(pb), sg: null, pPos: [-0.72, 1.26, 0] });
      }

      // ---- Cozy Variant 2: Harvest Prize-Rosette Wreath + Twin Streamers + Spinning Pinwheel + Star Lantern ----
      {
        const cb = new Builder(), pb = new Builder(), sb = new Builder();
        cb.rigid(true); pb.rigid(true); sb.rigid(true);
        const marigold = 0xf08c3a, sage = 0x6cb478;
        oakPole(cb, 1.62);
        // Pleated harvest rosette wreath at y = 0.84 + twin angled fluttering ribbons
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          cb.ball(i % 2 ? cream : marigold, 0.16, 1, Math.cos(a) * 0.44, 0.84 + Math.sin(a) * 0.44, 0, 1, 1, 0.48);
        }
        cb.cyl(berry, 0.36, 0.36, 0.13, 12, 0, 0.84, 0, H);
        cb.cyl(gold, 0.24, 0.24, 0.155, 10, 0, 0.84, 0, H);
        for (const fz of [0.085, -0.085]) cb.gball(0xffe07a, 1.9, 0.1, 1, 0, 0.84, fz);
        cb.sym((s) => {
          cb.cbox(cream, 0.34, 0.96, 0.08, s * 0.34, 0.28, -0.02, 0.03, 0, 0, s * -0.28);
          cb.cbox(s > 0 ? berry : sage, 0.24, 0.9, 0.1, s * 0.34, 0.28, -0.02, 0.02, 0, 0, s * -0.28);
          cb.ball(gold, 0.075, 0, s * 0.48, -0.18, -0.02);
        });
        // Spinning 6-petal paper festival pinwheel on the masthead
        sb.cyl(wood, 0.06, 0.06, 0.14, 8, 0, 0, 0, H);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const pc = [berry, gold, 0x64b8e0][i % 3];
          sb.tbox(pc, 0.15, 0.34, 0.04, 0.55, 1, Math.cos(a) * 0.19, Math.sin(a) * 0.19, 0, 0.22, 0, a - H);
        }
        sb.ball(cream, 0.065, 0, 0, 0, 0.07);
        sb.ball(cream, 0.065, 0, 0, 0, -0.07);
        // Swinging glowing star charm
        pb.cyl(gold, 0.016, 0.016, 0.14, 5, 0, -0.06, 0);
        pb.gbox(0xffd85a, 2.2, 0.24, 0.24, 0.09, 0, -0.26, 0);
        pb.gbox(0xffe998, 2.2, 0.24, 0.24, 0.09, 0, -0.26, 0, 0, 0, Math.PI / 4);
        variants.push({ cg: finish(cb), pg: finish(pb), sg: finish(sb), pPos: [0.62, 0.86, 0], sPos: [0, 1.66, 0.07], sAxis: 'z' });
      }

      // ---- Cozy Variant 3: Baker's Rolling-Pin Patchwork Quilt + Puffy Chef's Toque + Copper Kettle Lamp ----
      {
        const cb = new Builder(), pb = new Builder(); cb.rigid(true); pb.rigid(true);
        const honey = 0xf2ad52, cinnamon = 0xd85648, copper = 0xd87c46;
        oakPole(cb, 1.38);
        // Wooden baker's rolling pin crossbar with painted handles
        cb.axle(0xd9a066, 0.095, 1.26, 10, 0, 1.26, 0);
        cb.sym((s) => {
          cb.axle(berry, 0.048, 0.32, 8, s * 0.76, 1.26, 0);
          cb.ball(berry, 0.065, 0, s * 0.92, 1.26, 0);
        });
        // Puffy white pleated Chef's Toque topper with berry ribbon band
        cb.cyl(0xfffaf2, 0.185, 0.165, 0.2, 10, 0, 1.46, 0);
        cb.cyl(berry, 0.18, 0.175, 0.06, 10, 0, 1.39, 0);
        cb.ball(0xffffff, 0.19, 1, 0, 1.66, 0);
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          cb.ball(0xfffaf2, 0.135, 1, Math.cos(a) * 0.125, 1.63, Math.sin(a) * 0.125);
        }
        // Cozy 2x2 stitched patchwork hearth quilt + cream heart emblem + yarn fringe
        cb.cbox(cream, 1.12, 1.12, 0.1, 0, 0.62, 0, 0.06);
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
          cb.cbox(sx * sy > 0 ? honey : cinnamon, 0.44, 0.44, 0.125, sx * 0.25, 0.62 + sy * 0.25, 0, 0.03);
          cb.ball(cream, 0.045, 0, sx * 0.44, 0.62 + sy * 0.44, 0.06);
        }
        for (let i = -2; i <= 2; i++) cb.cone(i % 2 ? cream : gold, 0.065, 0.18, 6, i * 0.21, -0.02, 0, Math.PI);
        for (const fz of [0.075, -0.075]) {
          cb.ball(cream, 0.12, 1, -0.06, 0.66, fz, 1, 1.05, 0.45);
          cb.ball(cream, 0.12, 1, 0.06, 0.66, fz, 1, 1.05, 0.45);
          cb.cone(cream, 0.16, 0.18, 8, 0, 0.54, fz, Math.PI, 0, 0);
        }
        // Swinging glowing copper tea-kettle charm
        pb.torus(wood, 0.11, 0.02, 0, -0.14, 0, 0, 0, 0, 8);
        pb.ball(copper, 0.155, 1, 0, -0.28, 0, 1.08, 0.88, 1.08);
        pb.cyl(gold, 0.08, 0.09, 0.04, 8, 0, -0.15, 0);
        pb.cyl(copper, 0.028, 0.045, 0.16, 6, 0.15, -0.24, 0, 0, 0, -0.85);
        pb.gball(0xffbe4a, 2.2, 0.095, 0, 0, -0.3, 0.09);
        pb.gball(0xffbe4a, 2.2, 0.095, 0, 0, -0.3, -0.09);
        variants.push({ cg: finish(cb), pg: finish(pb), sg: null, pPos: [0.8, 1.2, 0] });
      }

      // ---- Cozy Variant 4: Sunny Terrace Café Parasol + Gelato Board & Bunting + Brass Service Bell ----
      {
        const cb = new Builder(), pb = new Builder(); cb.rigid(true); pb.rigid(true);
        const coral = 0xe45578, mint = 0x7ac89a;
        oakPole(cb, 1.82);
        // Octagonal striped café umbrella canopy + scalloped valance + finial
        cb.cone(coral, 0.86, 0.35, 8, 0, 1.62, 0);
        cb.cone(cream, 0.56, 0.25, 8, 0, 1.7, 0);
        cb.ball(gold, 0.08, 1, 0, 1.87, 0);
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          cb.cbox(i % 2 ? cream : coral, 0.32, 0.13, 0.06, Math.cos(a) * 0.78, 1.4, Math.sin(a) * 0.78, 0.02, 0, -a + H, 0);
        }
        // Framed café gelato menu board + draped colourful bunting pennants underneath
        cb.axle(gold, 0.044, 1.42, 8, 0, 1.08, 0);
        cb.sym((s) => cb.ball(gold, 0.075, 0, s * 0.73, 1.08, 0));
        cb.cbox(wood, 0.94, 0.88, 0.1, 0, 0.6, 0, 0.05);
        cb.cbox(cream, 0.78, 0.72, 0.125, 0, 0.6, 0, 0.03);
        for (let i = -2; i <= 2; i++) {
          const pc = [gold, mint, 0x64b8e0, coral][Math.abs(i) % 4];
          cb.cone(pc, 0.105, 0.24, 4, i * 0.26, 0.98 - (2 - Math.abs(i)) * 0.03, 0.08, Math.PI);
          cb.cone(pc, 0.105, 0.24, 4, i * 0.26, 0.98 - (2 - Math.abs(i)) * 0.03, -0.08, Math.PI);
        }
        // Double-sided gelato/ice-cream cone sign medallion
        for (const fz of [0.078, -0.078]) {
          cb.cone(0xd9964e, 0.12, 0.28, 8, 0, 0.44, fz, Math.PI);
          cb.ball(0xff9bb2, 0.13, 1, 0, 0.63, fz, 1, 0.95, 0.55);
          cb.ball(cream, 0.095, 1, 0, 0.74, fz, 1, 0.95, 0.55);
          cb.ball(berry, 0.045, 0, 0, 0.83, fz);
        }
        // Swinging brass café service bell with glowing pearl clapper
        pb.cyl(wood, 0.018, 0.018, 0.12, 5, 0, -0.05, 0);
        pb.torus(gold, 0.05, 0.018, 0, -0.12, 0, 0, 0, 0, 8);
        pb.cyl(gold, 0.07, 0.17, 0.22, 10, 0, -0.25, 0);
        pb.torus(cream, 0.165, 0.022, 0, -0.35, 0, H, 0, 0, 10);
        pb.gball(0xffe484, 2.3, 0.075, 0, 0, -0.4, 0);
        variants.push({ cg: finish(cb), pg: finish(pb), sg: null, pPos: [0.68, 1.06, 0] });
      }

      // ---- Cozy Variant 5: Silver Cloche Platter Shield + Crossed Golden Ladles + Velvet Escutcheon ----
      {
        const cb = new Builder(), pb = new Builder(); cb.rigid(true); pb.rigid(true);
        const silver = 0xd6dce6, velvet = 0xc82e58;
        oakPole(cb, 1.54);
        cb.axle(gold, 0.052, 1.54, 8, 0, 1.34, 0);
        cb.sym((s) => {
          cb.ball(gold, 0.09, 1, s * 0.8, 1.34, 0);
          cb.cyl(gold, 0.024, 0.028, 0.88, 6, s * 0.22, 1.52, 0.08, 0, 0, s * -0.58);
          cb.ball(gold, 0.085, 1, s * 0.46, 1.84, 0.08, 1, 0.7, 1);
        });
        cb.cyl(silver, 0.28, 0.3, 0.06, 12, 0, 1.58, 0);
        cb.ball(silver, 0.26, 2, 0, 1.66, 0, 1.05, 0.85, 1.05);
        cb.ball(gold, 0.07, 1, 0, 1.9, 0);
        cb.cbox(cream, 1.08, 1.14, 0.1, 0, 0.68, 0, 0.06);
        cb.cbox(velvet, 0.9, 0.96, 0.125, 0, 0.68, 0, 0.05);
        for (const fz of [0.08, -0.08]) {
          cb.cyl(silver, 0.3, 0.3, 0.04, 12, 0, 0.68, fz, H);
          cb.torus(gold, 0.3, 0.028, 0, 0.68, fz * 1.15, 0, 0, 0, 12);
          cb.gball(0xff7aa8, 2.2, 0.09, 0, 0, 0.68, fz * 1.3);
        }
        pb.cyl(gold, 0.018, 0.018, 0.14, 5, 0, -0.06, 0);
        pb.cyl(silver, 0.16, 0.12, 0.22, 8, 0, -0.24, 0);
        pb.gball(0xff7aa8, 2.2, 0.1, 0, 0, -0.38, 0);
        variants.push({ cg: finish(cb), pg: finish(pb), sg: null, pPos: [-0.72, 1.3, 0] });
      }
    } else {
      // War dorsal harness: Chorus command spine, armored pauldron crests, whip aerials & glowing spine conduit
      const dark = 0x242832, mid = 0x444d5e, steel = 0x687388, pink = 0xff3ad0, haz = 0xf2bc30;
      const goldG = 0xffc830, mendG = 0x3aff8a, lockG = 0xd84aff, ordG = 0xff5a24, prismG = 0x2ee6ff;
      hb.cbox(dark, 0.82, 0.62, 0.34, 0, -0.04, -0.16, 0.05);
      hb.tbox(mid, 0.68, 0.46, 0.16, 0.82, 0.85, 0, -0.02, -0.32);
      hb.gbox(pink, 2.2, 0.14, 0.42, 0.06, 0, -0.02, -0.4);
      hb.sym((s) => {
        hb.tbox(0x323848, 0.38, 0.16, 0.66, 0.78, 0.9, s * 0.56, 0.2, 0.26, 0.12, s * -0.08, s * -0.2);
        hb.box(haz, 0.3, 0.055, 0.12, s * 0.58, 0.29, 0.4, 0.12, 0, s * -0.2);
        hb.gball(pink, 2.3, 0.05, 0, s * 0.66, 0.27, 0.52);
        hb.cyl(steel, 0.022, 0.042, 1.36, 6, s * 0.38, 0.78, -0.22, -0.12, 0, s * -0.26);
        hb.gball(pink, 2.6, 0.058, 0, s * 0.55, 1.42, -0.3);
        hb.gbox(pink, 1.9, 0.055, 0.055, 0.2, s * 0.35, -0.06, -0.34);
      });
      hb.cbox(0x323846, 0.14, 1.56, 0.16, 0, 0.94, -0.22, 0.03);
      hb.gbox(pink, 2.1, 0.045, 1.36, 0.18, 0, 0.94, -0.22);
      for (const y of [0.42, 0.96, 1.48]) hb.box(haz, 0.19, 0.07, 0.2, 0, y, -0.22);

      const warSpine = (cb, topY = 1.42, gc = pink) => {
        cb.cbox(0x323846, 0.12, topY + 1.1, 0.13, 0, (topY - 1.1) / 2, 0, 0.03);
        cb.gbox(gc, 2.0, 0.04, topY + 0.9, 0.15, 0, (topY - 1.1) / 2, 0);
      };

      // ---- War Variant 0 (Signal): Winged Signum + Gold Transceiver Halo + Flare Censer ----
      {
        const cb = new Builder(), pb = new Builder(); cb.rigid(true); pb.rigid(true);
        warSpine(cb, 1.42, goldG);
        cb.torus(0x3a4252, 0.28, 0.055, 0, 1.6, 0, 0, 0, 0, 12);
        cb.torus(steel, 0.24, 0.04, 0, 1.6, 0, 0, H, 0, 10);
        cb.gball(goldG, 2.7, 0.15, 1, 0, 1.6, 0);
        cb.cone(haz, 0.06, 0.26, 4, 0, 1.98, 0);
        cb.cbox(dark, 1.58, 0.16, 0.18, 0, 1.28, 0, 0.04);
        cb.sym((s) => {
          cb.box(haz, 0.22, 0.18, 0.2, s * 0.46, 1.28, 0);
          cb.tbox(mid, 0.36, 0.44, 0.14, 0.55, 0.8, s * 0.84, 1.4, 0, 0, 0, s * -0.46);
          cb.gbox(goldG, 2.4, 0.26, 0.055, 0.16, s * 0.82, 1.4, 0, 0, 0, s * -0.46);
          cb.gbox(goldG, 2.3, 0.08, 1.08, 0.155, s * 0.45, 0.64, 0);
          cb.tbox(dark, 0.34, 0.38, 0.11, 1.18, 1, s * 0.28, -0.1, 0);
          for (const y of [0.84, 0.6]) cb.box(haz, 0.34, 0.075, 0.175, s * 0.13, y, 0, 0, 0, s * -0.46);
        });
        cb.cbox(dark, 1.02, 1.2, 0.12, 0, 0.64, 0, 0.04);
        cb.cbox(0x523e14, 0.8, 1.0, 0.14, 0, 0.64, 0, 0.03);
        cb.gbox(0xffe680, 2.6, 0.22, 0.22, 0.185, 0, 0.36, 0, 0, 0, Math.PI / 4);
        pb.cyl(steel, 0.022, 0.022, 0.14, 5, 0, -0.06, 0);
        pb.cyl(dark, 0.15, 0.12, 0.34, 6, 0, -0.26, 0);
        pb.gcyl(goldG, 2.5, 0.158, 0.158, 0.12, 8, 0, -0.26, 0);
        pb.cone(haz, 0.09, 0.17, 6, 0, -0.5, 0, Math.PI);
        variants.push({ cg: finish(cb), pg: finish(pb), sg: null, pPos: [0.68, 1.26, 0] });
      }

      // ---- War Variant 1 (Triage): Emerald Bio-Caduceus Cross + Twin Med-Vials + Restoration Censer ----
      {
        const cb = new Builder(), pb = new Builder(); cb.rigid(true); pb.rigid(true);
        warSpine(cb, 1.5, mendG);
        cb.torus(mid, 0.34, 0.05, 0, 1.62, 0, 0, 0, 0, 12);
        cb.gbox(mendG, 2.6, 0.48, 0.14, 0.14, 0, 1.62, 0);
        cb.gbox(mendG, 2.6, 0.14, 0.48, 0.14, 0, 1.62, 0);
        cb.cbox(dark, 1.46, 0.16, 0.18, 0, 1.24, 0, 0.04);
        cb.sym((s) => {
          cb.cyl(mid, 0.13, 0.13, 0.68, 8, s * 0.56, 0.68, 0);
          cb.gcyl(mendG, 2.4, 0.1, 0.1, 0.48, 8, s * 0.56, 0.68, 0);
          cb.torus(steel, 0.14, 0.03, s * 0.56, 0.94, 0, H, 0, 0, 8);
          cb.torus(steel, 0.14, 0.03, s * 0.56, 0.42, 0, H, 0, 0, 8);
        });
        cb.cbox(dark, 0.88, 1.06, 0.12, 0, 0.64, 0, 0.04);
        cb.cbox(0x164a32, 0.7, 0.88, 0.14, 0, 0.64, 0, 0.03);
        cb.gbox(mendG, 2.5, 0.44, 0.14, 0.17, 0, 0.64, 0);
        cb.gbox(mendG, 2.5, 0.14, 0.44, 0.17, 0, 0.64, 0);
        pb.cyl(steel, 0.02, 0.02, 0.14, 5, 0, -0.06, 0);
        pb.gcyl(mendG, 2.5, 0.13, 0.13, 0.28, 8, 0, -0.26, 0);
        pb.cyl(dark, 0.15, 0.15, 0.06, 8, 0, -0.13, 0);
        pb.cyl(dark, 0.15, 0.15, 0.06, 8, 0, -0.39, 0);
        variants.push({ cg: finish(cb), pg: finish(pb), sg: null, pPos: [-0.68, 1.22, 0] });
      }

      // ---- War Variant 2 (Lockdown): Twin-Vane Snare Split-Pennant + Violet Trident + Tether Pod ----
      {
        const cb = new Builder(), pb = new Builder(); cb.rigid(true); pb.rigid(true);
        warSpine(cb, 1.54, lockG);
        cb.cone(haz, 0.07, 0.42, 4, 0, 1.82, 0);
        cb.sym((s) => {
          cb.cbox(mid, 0.88, 0.14, 0.16, s * 0.42, 1.32, 0, 0.03, 0, 0, s * 0.24);
          cb.cone(lockG, 0.055, 0.34, 4, s * 0.32, 1.68, 0, 0, 0, s * -0.28);
          cb.tbox(dark, 0.46, 1.24, 0.11, 0.42, 0.88, s * 0.42, 0.56, 0, 0, 0, s * -0.22);
          cb.tbox(0x461868, 0.32, 1.08, 0.13, 0.42, 0.88, s * 0.42, 0.58, 0, 0, 0, s * -0.22);
          cb.gbox(lockG, 2.4, 0.07, 1.14, 0.145, s * 0.58, 0.58, 0, 0, 0, s * -0.22);
          cb.box(haz, 0.28, 0.07, 0.15, s * 0.38, 0.86, 0, 0, 0, s * -0.22);
        });
        cb.gball(lockG, 2.6, 0.15, 1, 0, 1.26, 0);
        pb.cyl(steel, 0.02, 0.02, 0.14, 5, 0, -0.06, 0);
        pb.ball(dark, 0.15, 1, 0, -0.24, 0);
        pb.gball(lockG, 2.5, 0.09, 0, 0, -0.24, 0.1);
        pb.gball(lockG, 2.5, 0.09, 0, 0, -0.24, -0.1);
        variants.push({ cg: finish(cb), pg: finish(pb), sg: null, pPos: [0.76, 1.38, 0] });
      }

      // ---- War Variant 3 (Ordnance): Rotating Telemetry Dish + Orange Crosshair Grid + Targeter Beacon ----
      {
        const cb = new Builder(), pb = new Builder(), sb = new Builder();
        cb.rigid(true); pb.rigid(true); sb.rigid(true);
        warSpine(cb, 1.42, ordG);
        cb.cbox(mid, 1.48, 0.16, 0.18, 0, 1.2, 0, 0.03);
        cb.sym((s) => {
          cb.cyl(dark, 0.14, 0.14, 0.28, 8, s * 0.68, 1.2, 0, H);
          cb.gcyl(ordG, 2.4, 0.09, 0.09, 0.31, 8, s * 0.68, 1.2, 0, H);
        });
        cb.cbox(dark, 0.96, 1.1, 0.12, 0, 0.58, 0, 0.04);
        cb.cbox(0x4e2218, 0.78, 0.92, 0.14, 0, 0.58, 0, 0.03);
        cb.gbox(ordG, 2.5, 0.64, 0.07, 0.16, 0, 0.58, 0);
        cb.gbox(ordG, 2.5, 0.07, 0.76, 0.16, 0, 0.58, 0);
        cb.torus(haz, 0.24, 0.035, 0, 0.58, 0.07, 0, 0, 0, 10);
        cb.torus(haz, 0.24, 0.035, 0, 0.58, -0.07, 0, 0, 0, 10);
        sb.cyl(mid, 0.1, 0.12, 0.14, 8, 0, 0, 0);
        sb.cyl(steel, 0.4, 0.12, 0.15, 12, 0, 0.16, 0.06, 0.75);
        sb.gball(ordG, 2.6, 0.085, 0, 0, 0.24, 0.19);
        sb.cyl(steel, 0.02, 0.03, 0.48, 5, -0.18, 0.26, -0.08);
        pb.cyl(steel, 0.02, 0.02, 0.14, 5, 0, -0.06, 0);
        pb.torus(mid, 0.15, 0.03, 0, -0.26, 0, 0, 0, 0, 10);
        pb.gball(ordG, 2.5, 0.095, 0, 0, -0.26, 0);
        variants.push({ cg: finish(cb), pg: finish(pb), sg: finish(sb), pPos: [-0.66, 1.14, 0], sPos: [0, 1.4, 0], sAxis: 'y' });
      }

      // ---- War Variant 4 (Prism): Choir Reliquary Cage + Cyan Harmonic Prism + Beam Chimes ----
      {
        const cb = new Builder(), pb = new Builder(); cb.rigid(true); pb.rigid(true);
        warSpine(cb, 1.54, prismG);
        for (let i = 0; i < 4; i++) cb.torus(mid, 0.42, 0.042, 0, 1.0, 0, 0, (i / 4) * Math.PI, 0, 12);
        cb.torus(haz, 0.44, 0.035, 0, 1.0, 0, H, 0, 0, 12);
        cb.gbox(prismG, 2.8, 0.28, 0.42, 0.28, 0, 1.0, 0, 0.4, 0.6, 0.4);
        cb.cone(haz, 0.12, 0.26, 6, 0, 1.56, 0);
        cb.gball(0x9af8ff, 2.7, 0.1, 0, 0, 1.74, 0);
        cb.sym((s) => {
          cb.torus(steel, 0.28, 0.04, s * 0.46, 1.16, 0, 0, 0, 0, 10);
          cb.tbox(0x14425c, 0.24, 0.88, 0.1, 0.65, 1, s * 0.58, 0.44, 0, 0, 0, s * -0.14);
          cb.gbox(prismG, 2.4, 0.07, 0.82, 0.12, s * 0.58, 0.44, 0, 0, 0, s * -0.14);
        });
        pb.cyl(steel, 0.02, 0.02, 0.14, 5, 0, -0.06, 0);
        for (const cx of [-0.06, 0, 0.06]) pb.gcyl(prismG, 2.3, 0.025, 0.025, 0.32, 5, cx, -0.28, 0);
        pb.box(haz, 0.2, 0.06, 0.1, 0, -0.14, 0);
        variants.push({ cg: finish(cb), pg: finish(pb), sg: null, pPos: [0.68, 1.06, 0] });
      }

      // ---- War Variant 5 (Aegis): Tuning-Fork Bulwark Standard + Louvre Shield + Hex Plummet ----
      {
        const cb = new Builder(), pb = new Builder(); cb.rigid(true); pb.rigid(true);
        warSpine(cb, 1.44, pink);
        cb.cbox(mid, 1.54, 0.18, 0.2, 0, 1.34, 0, 0.04);
        for (let i = -3; i <= 3; i++) cb.box(i % 2 ? haz : dark, 0.18, 0.2, 0.22, i * 0.2, 1.34, 0);
        cb.sym((s) => {
          cb.cbox(mid, 0.14, 0.64, 0.14, s * 0.28, 1.74, 0, 0.02, 0, 0, s * -0.08);
          cb.gbox(pink, 2.3, 0.05, 0.48, 0.16, s * 0.24, 1.76, 0);
          cb.tbox(mid, 0.28, 0.96, 0.14, 0.72, 1, s * 0.56, 0.68, 0, 0, 0, s * 0.08);
        });
        cb.gball(0xff8ae8, 2.8, 0.16, 1, 0, 1.82, 0);
        cb.cbox(dark, 1.06, 1.18, 0.14, 0, 0.66, 0, 0.08);
        for (const y of [0.36, 0.66, 0.96]) {
          cb.box(mid, 0.84, 0.14, 0.18, 0, y, 0);
          cb.gbox(pink, 2.2, 0.72, 0.055, 0.19, 0, y - 0.06, 0);
        }
        pb.cyl(steel, 0.022, 0.022, 0.16, 5, 0, -0.07, 0);
        pb.cyl(mid, 0.16, 0.16, 0.26, 6, 0, -0.26, 0);
        pb.gbox(haz, 2.2, 0.22, 0.08, 0.22, 0, -0.26, 0);
        pb.cone(dark, 0.14, 0.18, 6, 0, -0.46, 0, Math.PI);
        variants.push({ cg: finish(cb), pg: finish(pb), sg: null, pPos: [-0.7, 1.26, 0] });
      }
    }

    const hg = finish(hb);
    return () => {
      const root = new THREE.Group(), harness = clonePart(hg), crest = new THREE.Group();
      const vNodes = variants.map((v) => {
        const vg = new THREE.Group(), cg = clonePart(v.cg), pendant = clonePart(v.pg);
        pendant.position.set(v.pPos[0], v.pPos[1], v.pPos[2]);
        vg.add(cg, pendant);
        let spin = null;
        if (v.sg && v.sPos) {
          spin = clonePart(v.sg);
          spin.position.set(v.sPos[0], v.sPos[1], v.sPos[2]);
          vg.add(spin);
        }
        vg.userData.pendant = pendant; vg.userData.spin = spin; vg.userData.sAxis = v.sAxis || 'y';
        vg.visible = false;
        crest.add(vg);
        return vg;
      });
      vNodes[0].visible = true;
      crest.position.set(0, 1.56, -0.2);
      root.add(harness, crest);
      root.userData.crest = crest; root.userData.variants = vNodes; root.userData.lift = 0;
      return root;
    };
  }
  _build() {
    const war = (this.war = Theme.idx === 1), sc = this.g.scene;
    const mk = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false });
    // market colours are warm and saturated against pale ground; war colours are bright against the dark
    this.flagCol = war ? 0xff3ad0 : 0xe05260;
    this.mats = { link: mk(war ? 0xff3ad0 : 0x7a3ad8, war ? 0.85 : 0.95), heal: mk(war ? 0x3aff8a : 0x1f9a5a, 0.85), haste: mk(war ? 0x2ee6ff : 0xe07a10, 0.85), ward: mk(war ? 0xffb04a : 0xc8307a, 0.85), watch: mk(war ? 0xffffff : 0x5a4a3a, war ? 0.5 : 0.6), order: mk(war ? 0xff7ae8 : 0xffb838, 0.88) };
    this.geo = { bar: new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5) };
    const bars = (mat, n) => { const out = /** @type {any} */ ([]); for (let i = 0; i < n; i++) { const m = new THREE.Mesh(this.geo.bar, mat); m.visible = false; m.frustumCulled = false; m.userData.dyn = true; sc.add(m); out.push(m); } out.n = 0; return out; };
    this.mats.row = mk(war ? 0xff5ae0 : 0xd94858, 0.88); // warm berry-rose in market, bright magenta in war
    this.bars = { row: bars(this.mats.row, 12), link: bars(this.mats.link, 8), heal: bars(this.mats.heal, 3), haste: bars(this.mats.haste, 3), ward: bars(this.mats.ward, 3), watch: bars(this.mats.watch, 2), order: bars(this.mats.order, 6) };
    for (const m of this.bars.row) m.renderOrder = 6; // over the floor's decals and splats
    const makeStd = this._buildStandard(war);
    this.flags = [];
    for (let i = 0; i < 6; i++) { const grp = makeStd(); grp.visible = false; grp.traverse((o) => { o.frustumCulled = false; o.userData.dyn = true; }); sc.add(grp); this.flags.push(grp); }
  }
  _stdCol(vIdx) { const m = STD_META[vIdx] || STD_META[0]; return m.col[this.war ? 1 : 0]; }
  _prefStd(sq) {
    const L = sq.leader, ai = L && L.def && L.def.ai;
    if (ai === 'medic' || ai === 'a_relink') return 1;
    if (ai === 'a_trapper' || ai === 'a_tether' || ai === 'a_hook') return 2;
    if (ai === 'artillery' || ai === 'bomber' || ai === 'a_lobber') return 3;
    if (ai === 'sniper' || ai === 'a_laser' || ai === 'turret') return 4;
    if (ai === 'shield' || ai === 'a_wall' || ai === 'heavy') return 5;
    return TPL_STD[sq.tpl] ?? 0;
  }
  _variantOf(sq) {
    if (sq.stdVar !== undefined) return sq.stdVar;
    const nV = STD_META.length, inUse = new Set();
    for (const o of this.T.all) if (o !== sq && o.stdVar !== undefined && o.leader && o.leader.alive && !o.broken) inUse.add(o.stdVar);
    const pref = this._prefStd(sq), rec = this._recentStd, seq = this._stdSeq++;
    let pick = -1;
    if (!inUse.has(pref) && !rec.includes(pref)) pick = pref;
    for (let pass = 0; pick < 0 && pass < 3; pass++) {
      for (let k = 0; k < nV; k++) {
        const c = (pref + seq + k) % nV;
        if (pass === 0 && !inUse.has(c) && !rec.includes(c)) { pick = c; break; }
        if (pass === 1 && !inUse.has(c) && rec[rec.length - 1] !== c) { pick = c; break; }
        if (pass === 2 && rec[rec.length - 1] !== c) { pick = c; break; }
      }
    }
    if (pick < 0) pick = seq % nV;
    rec.push(pick); if (rec.length > 3) rec.shift();
    return (sq.stdVar = pick);
  }
  _mountOf(L) {
    if (L._leadMount) return L._leadMount;
    const m = L.mech; if (!m || !m.torso || !m.core) return null;
    const C = m.core, bk = m.backBase || C.back || [0, 0.5, -0.46];
    const cw = clamp(C.shoulderX || 0.64, 0.48, 0.96);
    const shY = clamp((C.shoulderY ?? bk[1] ?? 0.6) + 0.04, 0.28, 1.25);
    const hasBack = !!(m.backKind && m.backKind !== 'none');
    const bz = clamp((bk[2] ?? -0.46) - (hasBack ? 0.24 : 0.03), -1.12, -0.34);
    const headBase = C.head && Number.isFinite(C.head[1]) ? C.head[1] : shY + 0.35;
    const headTop = Math.max(headBase + 0.62, (m.height || 2.5) - (m.legs && m.legs.hipY ? m.legs.hipY : 1.0));
    const crestY = clamp(Math.max(1.56, headTop - shY + 0.42), 1.52, 2.28);
    return (L._leadMount = { shY, bz, crestY, fitK: clamp(cw / 0.68, 0.88, 1.18) });
  }
  _placeFlag(F, L, sq, now) {
    const g = this.g, M = this._mountOf(L);
    const surge = sq.cast ? 1.85 : L._enraged ? 1.28 : sq.raisedT > now || sq.orderT > now ? 1 : 0;
    const vIdx = this._variantOf(sq), vars = F.userData.variants;
    for (let i = 0; i < vars.length; i++) vars[i].visible = i === vIdx;
    const active = vars[vIdx], pendant = active.userData.pendant, spin = active.userData.spin;
    F.userData.lift = damp(F.userData.lift || 0, surge, 9, 1 / 60);
    const lift = F.userData.lift, crest = F.userData.crest;
    let tyaw = L.aim ?? L.heading ?? 0;
    if (M && L.mech && L.mech.torso) {
      const tg = L.mech.torso; tg.updateMatrixWorld(true);
      _v2.set(0, M.shY, M.bz).applyMatrix4(tg.matrixWorld);
      F.position.copy(_v2);
      tg.getWorldQuaternion(_qw); F.quaternion.copy(_qw);
      _eu.setFromQuaternion(_qw, 'YXZ'); tyaw = _eu.y;
      const ms = L.mech.scale || L.def.scale || 1, s = ms * M.fitK * FORM.flag.k * (L.def.elite ? 1.06 : 1) * (L._enraged ? 1.08 : 1);
      F.scale.set(s, s * FORM.flag.tall, s);
      crest.position.set(0, M.crestY + lift * 0.36, -0.2);
    } else {
      F.position.set(L.x, (L.gy || 0) + (L.y || 0) + 1.15, L.z);
      F.rotation.set(0, tyaw, 0);
      const s = FORM.flag.k * (L._enraged ? 1.08 : 1); F.scale.set(s, s * FORM.flag.tall, s);
      crest.position.set(0, 1.56 + lift * 0.36, -0.2);
    }
    const cam = g.px && g.px.camera, cyaw = cam ? Math.atan2(cam.position.x - L.x, cam.position.z - L.z) : 0;
    let rel = angDiff(tyaw, cyaw);
    if (rel > 1.5708) rel -= Math.PI; else if (rel < -1.5708) rel += Math.PI;
    crest.scale.setScalar(1 + lift * (FORM.flag.raised - 1));
    crest.rotation.y = clamp(rel * 0.68, -0.82, 0.82) + Math.sin(now * (L._enraged ? 5.2 : 2.5) + L.x * 0.7) * (0.08 + lift * 0.08);
    pendant.rotation.z = Math.sin(now * (3.6 + lift * 3.4) + L.z) * (0.18 + lift * 0.16);
    pendant.rotation.x = Math.cos(now * 2.9 + L.x) * 0.12;
    if (spin) spin.rotation[active.userData.sAxis] = now * (2.2 + lift * 3.0) + L.x;
    return vIdx;
  }
  _bar(kind, ax, ay, az, bx, by, bz, w) {
    const B = this.bars[kind]; if (B.n >= B.length) return; const m = B[B.n++];
    m.visible = true; m.position.set(ax, ay, az); _v.set(bx, by, bz); m.lookAt(_v); m.scale.set(w, w, Math.max(0.01, hyp(bx - ax, by - ay, bz - az)));
  }
  _draw() {
    const T = this.T, g = this.g, now = g.time, pulse = 0.75 + 0.25 * Math.sin(now * 7);
    for (const k in this.bars) this.bars[k].n = 0;
    let f = 0;
    for (const sq of T.all) {
      if (!sq.tpl || sq.ax === undefined) continue;
      const L = sq.leader;
      if (L && L.alive && !sq.broken && f < this.flags.length) { // the dorsal command standard worn by whoever leads
        const F = this.flags[f++]; F.visible = true; const vIdx = this._placeFlag(F, L, sq, now);
        const rCol = this._stdCol(vIdx), enr = !!L._enraged;
        if (now >= (sq.ringAt || 0)) { sq.ringAt = now + (enr ? 0.48 : 0.85); g.fx.ring(L.x, L.z, L.radius + 0.45, L.radius + (enr ? 2.2 : 1.5), enr ? 0.55 : 0.9, rCol, enr ? 2.4 : 1.9, enr ? 0.22 : 0.12); }
        if (enr && g.fx.glow && Math.random() < 0.35) g.fx.glow.spawn(F.position.x + rand(-0.4, 0.4), F.position.y + 1.8, F.position.z + rand(-0.4, 0.4), rand(-0.6, 0.6), rand(1.2, 2.4), rand(-0.6, 0.6), 0.35, 0.16, 0.02, 0xffffff, rCol, 0, 0, 0, 2);
        if (sq.cast) g.fx.beam(F.position.x, F.position.y + 1.8 * F.scale.y, F.position.z, F.position.x, F.position.y + 8.5, F.position.z, rCol, sq.cast.enrage ? 0.22 : 0.12, 0.05, 2.4);
        if (sq.orderT > now) {
          const ly = F.position.y + 1.8 * F.scale.y; let c = 0;
          for (const m of sq.members) if (m !== L && m.alive && (m.cmdUntil || 0) > now && c++ < 3) this._bar('order', F.position.x, ly, F.position.z, m.x, 1.85 + (m.gy || 0), m.z, 0.09 * pulse);
        }
      }
      if (!sq.broken && sq.def && sq.def.shape !== 'hunt') { // the formation line: a cord along the ground through its front row, in the flag's colour, so a line reads as a line
        const R = this._row; R.length = 0; for (const m of sq.members) if (m.alive && m.slot && m.slot.sq === sq && (m.slot.role === 'front' || m.slot.role === 'wall') && !m.mv) R.push(m);
        if (R.length >= 2) { R.sort(BY_LAT); for (let i = 0; i + 1 < R.length; i++) { const a = R[i], b = R[i + 1]; if (hyp(a.x - b.x, a.z - b.z) < FORM.rowShow) this._bar('row', a.x, FORM.rowY + (a.gy || 0), a.z, b.x, FORM.rowY + (b.gy || 0), b.z, FORM.rowW * pulse); } }
      }
      const K = sq.links;
      for (let i = 0; i < K.length; i += 2) { const a = K[i], b = K[i + 1]; if (!this._linked(a, b, now)) continue; const w = a.braced && b.braced ? 0.4 : 0.22; this._bar('link', a.x, 1.25 + (a.gy || 0), a.z, b.x, 1.25 + (b.gy || 0), b.z, w * pulse); this._bar('link', a.x, 2.05 + (a.gy || 0), a.z, b.x, 2.05 + (b.gy || 0), b.z, w * 0.6 * pulse); }
      for (const m of sq.members) {
        if (m.buffTo && m.buffTo.alive && m.alive) this._bar(m.buffKind, m.x, 2.3 + (m.gy || 0), m.z, m.buffTo.x, 1.9 + (m.buffTo.gy || 0), m.buffTo.z, 0.13 * pulse);
        if (m.watching && m.alive) { const pl = g.player; this._bar('watch', m.x, 1.9 + (m.gy || 0), m.z, pl.x, 1.2 + (pl.gy || 0), pl.z, 0.05); }
      }
    }
    for (; f < this.flags.length; f++) this.flags[f].visible = false;
    for (const k in this.bars) { const B = this.bars[k]; for (let i = B.n; i < B.length; i++) B[i].visible = false; }
  }

  // ---------------------------------------------------------------- words and horns
  _say(sq, x, z, pair, key, gap = 2.5, cls = 'warn') { const now = this.g.time, k = (sq ? sq.id : 0) + ':' + key; if (now < (this.sayAt[k] || 0)) return false; this.sayAt[k] = now + gap; this.g.floatText(x, 4.6, z, P(pair), cls); return true; }
  _horn(kind) {
    const a = this.g.audio; if (!a || !a.ctx || !(a.vol > 0) || !a.tone) return;
    const N = { form: [[196, 196, 0.16, 0], [262, 262, 0.22, 0.17]], lock: [[131, 131, 0.3, 0], [131, 131, 0.3, 0.34]], push: [[147, 220, 0.5, 0]], broke: [[330, 110, 0.6, 0]], open: [[392, 294, 0.2, 0]], pincer: [[523, 523, 0.08, 0], [659, 659, 0.12, 0.1]], order: [[262, 262, 0.11, 0], [330, 330, 0.11, 0.12], [392, 440, 0.22, 0.24]], enrage: [[220, 330, 0.14, 0], [330, 494, 0.16, 0.14], [494, 659, 0.32, 0.3]] }[kind] || [];
    for (const n of N) a.tone(kind === 'broke' ? 'triangle' : 'sawtooth', n[0], n[1], n[2], 0.05, { t: n[3] });
  }

  // ---------------------------------------------------------------- making and matching
  // spawn options for a scripted group (a hunt's round, a rush's burst): when the list makes one of this mission's formations,
  // it comes as that formation on purpose (planned squad + its drop shape); otherwise just `o`. Swarm kinds are its screen.
  waveOpts(list, o = {}) {
    const types = []; for (const [t, n] of list) if (!/^(swarm|scuttler|hopper)$/.test(t)) for (let k = 0; k < n; k++) types.push(t);
    const pl = this.g.player, id = types.length >= 2 ? bestFit(types, this.allowed, placeAt(this.g, pl.x, pl.z)) : null; if (!id) return o;
    this.stats.waves = (this.stats.waves || 0) + 1; const sq = this.plan(id); sq.round = true; return { ...o, squad: sq, form: this.dropForm(id) }; // (round: a scripted round's kills drop no repair orb in a boss's lead-in, battle.leanOrb)
  }
  // (an unknown template id gives a plain squad, matched to a formation later like any loose group)
  plan(id, o = {}) { const sq = this.T._new(); if (SQUADS[id]) this.make(sq, id); else sq.fitDone = false; sq.keep = this.g.time + (o.keep || 14); sq.planned = true; if (o.teach) sq.teach = true; return sq; }
  // seam (ent-core: spawn option `form`, entries.js): where each of a planned squad's units lands, in the template's own shape —
  // plates shoulder to shoulder in front, screen ahead of them, guns staggered behind, siege and support further back; flankers
  // wide on both sides. (units, x, z) -> [{ u, x, z, row, shared }], front row first, facing the player.
  dropForm(id) {
    const D = SQUADS[id]; if (!D) return null;
    return (units, x, z) => {
      const g = this.g, E = g.entries, pl = g.player, G = FORM.gap, R = FORM.rows, f = Math.atan2(pl.x - x, pl.z - z), fx = Math.sin(f), fz = Math.cos(f), rx = fz, rz = -fx;
      /** @type {Record<string, any[]>} */
      const rows = { screen: [], front: [], ranged: [], siege: [], support: [], flank: [] };
      const taken = [];
      for (const u of units) { const i = slotIndex(id, u.type, taken); let role = 'front'; if (i >= 0) { taken[i] = (taken[i] || 0) + 1; role = D.slots[i].role; } else if (u.role === 'ranged' || u.role === 'support') role = u.role; if (u.swarm) role = 'screen';
        const sd = D.slots.find((s) => s.role === role), k = role === 'wall' ? 'front' : role === 'overwatch' || role === 'guard' ? ((sd && sd.ward === 'siege') || role === 'overwatch' ? 'ranged' : 'front') : rows[role] ? role : 'front'; (u._wall = role === 'wall'); rows[k].push(u); }
      // (a guard drops just in front of its ward's row: ward 'ranged'/'support' guards stand with the front row, 'siege' guards one row up)
      const out = [], at = (lat, back, r) => { const px = x + rx * lat - fx * back, pz = z + rz * lat - fz * back; return E && E.spot ? E.spot(px, pz, 0, r) : { x: px, z: pz }; };
      const line = (L, back, row, gap) => { let w = 0; const lat = []; for (let i = 0; i < L.length; i++) { if (i) w += L[i]._wall && L[i - 1]._wall ? ((L[i].def.radius || 1) + (L[i - 1].def.radius || 1) + G.wall) : Math.max(gap, (L[i].def.radius || 1) + (L[i - 1].def.radius || 1) + 0.6); lat.push(w); }
        for (let i = 0; i < L.length; i++) { const p = at(lat[i] - w / 2, back + (row && i % 2 ? G.stagger : 0), 1.2); out.push({ u: L[i], x: p.x, z: p.z, row, shared: false }); } };
      { const F = rows.front, W = F.filter((u) => u._wall), O = F.filter((u) => !u._wall), half = O.length >> 1; rows.front = O.slice(0, half).concat(W, O.slice(half)); } // plates in the middle, the rest on the wings
      if (rows.screen.length) { let c = { x, z }; for (let i = 0; i < rows.screen.length; i++) { if (i % 3 === 0) c = at(((i / 3) % 2 ? 1 : -1) * Math.ceil(i / 6) * 3, -4.5, 1.6); out.push({ u: rows.screen[i], x: c.x + rand(-0.7, 0.7), z: c.z + rand(-0.7, 0.7), row: 0, shared: i % 3 > 0 }); } }
      const base = rows.front.length ? 0 : R.ranged;
      line(rows.front, 0, 0, D.gap || G.front);
      line(rows.ranged, R.ranged - base, 1, G.ranged);
      line(rows.siege, Math.max(0, R.siege - base), 2, G.ranged);
      line(rows.support, Math.max(0, R.support - base), 2, G.support);
      for (let i = 0; i < rows.flank.length; i++) { const p = at((i % 2 ? 1 : -1) * FORM.hunt.side * 0.6, 1, 1.4); out.push({ u: rows.flank[i], x: p.x, z: p.z, row: 0, shared: false }); }
      for (const u of units) delete u._wall;
      out.sort((a, b) => a.row - b.row);
      return out;
    };
  }
  // true while some of a planned squad are still on their way in (battery.pending: an entrance not yet done, or held back by the
  // frame budget), for at most FORM.waitIn seconds after it was planned. On the squad timer only.
  waiting(sq) { const g = this.g; if (!sq.planned || g.time - (sq.born || 0) > FORM.waitIn) return false; for (const r of g.pending) if (r.opts && r.opts.squad === sq) return true; return false; }
  make(sq, id) { sq.tpl = id; sq.def = SQUADS[id]; sq.fstate = 'march'; sq.stT = 0; sq.ax = undefined; sq.fa = 0; sq.links = sq.links || []; sq.links.length = 0; sq.wallRow = sq.wallRow || []; sq.broken = false; sq.fitDone = true; sq.openUntil = 0; sq.nextOpen = 0; sq.hunt = null; this.assign(sq); }
  _endBannerFx(sq) {
    if (sq.cast) { if (sq.cast.h) sq.cast.h.cancel(); sq.cast = null; }
    if (sq.prism) { for (const h of sq.prism.hs) if (h) h.cancel(); sq.prism = null; }
    if (sq.bLaser) { if (sq.bLaser.h) sq.bLaser.h.cancel(); sq.bLaser = null; }
  }
  unmake(sq) { this._endBannerFx(sq); sq.tpl = null; sq.def = null; sq.ax = undefined; sq.fstate = null; sq.broken = false; if (sq.links) sq.links.length = 0; if (sq.wallRow) sq.wallRow.length = 0; for (const m of sq.members) this._free(m); this.T._slots(sq); }
  _free(m) { m.slot = null; m.braced = false; m.linkN = 0; m.watching = false; this._unbuff(m); }
  // a loose group that arrived together: is it one of the formations this mission knows?
  fit(sq) {
    sq.fitDone = true; const ms = sq.members; if (ms.length < 2) return;
    for (const m of ms) if (m.mini || m.def.mini || m.isBoss || m.goal || m.def.holo) return;
    const id = bestFit(ms.map(typeOf), this.allowed, placeAt(this.g, sq.cx, sq.cz));
    if (id) { this.make(sq, id); this.T._lead(sq); }
  }
  // who stands where: slots by kind, then the geometry of each row
  assign(sq) {
    const D = sq.def; if (!D) return;
    const taken = [], G = FORM.gap, R = FORM.rows, fr = this._front, rg = this._ranged, sg = this._siege, sp = this._support; fr.length = rg.length = sg.length = sp.length = 0;
    const walls = sq.wallRow; walls.length = 0; let guards = 0, flank = 0;
    for (const m of sq.members) {
      if (!m.alive) continue;
      if (m.goal) { m.slot = null; continue; } // a raider with a goal of its own keeps no place in the line
      const i = slotIndex(sq.tpl, m.type, taken); let role, ward = null, lead = 0;
      if (i >= 0) { taken[i] = (taken[i] || 0) + 1; role = D.slots[i].role; ward = D.slots[i].ward || null; lead = D.slots[i].lead || 0; }
      else role = m.role === 'ranged' ? 'ranged' : m.role === 'support' ? 'support' : 'front'; // came along: it stands with its own kind
      const s = m.slot && m.slot.sq === sq ? m.slot : (m.slot = { sq, role, lat: 0, back: 0, ward: null, n: 0, lead: 0 });
      s.role = role; s.ward = ward; s.lead = lead;
      if (role === 'guard') s.n = guards++; else if (role === 'flank') s.n = flank++;
      else if (role === 'wall') walls.push(m); else if (role === 'front') fr.push(m); else if (role === 'siege') sg.push(m); else if (role === 'support') sp.push(m); else if (role !== 'screen') rg.push(m);
    }
    // each row is filled left to right by where its members already stand, so nobody has to cross a neighbour to reach its place
    { let fa = sq.fa || 0, cx = sq.ax, cz = sq.az;
      if (cx === undefined) { const tg = sq.target && sq.target.alive !== false ? sq.target : this.g.player; cx = 0; cz = 0; let n = 0; for (const m of sq.members) if (m.alive) { cx += m.x; cz += m.z; n++; } if (n) { cx /= n; cz /= n; } fa = Math.atan2(tg.x - cx, tg.z - cz); }
      const rx = Math.cos(fa), rz = -Math.sin(fa); for (const m of sq.members) m._lat = (m.x - cx) * rx + (m.z - cz) * rz;
      const by = (a, b) => a._lat - b._lat; walls.sort(by); fr.sort(by); rg.sort(by); sg.sort(by); sp.sort(by); }
    // the front row: plates shoulder to shoulder in the middle, everyone else on the wings
    const row = walls.slice(), half = fr.length >> 1; for (let i = half - 1; i >= 0; i--) row.unshift(fr[i]); for (let i = half; i < fr.length; i++) row.push(fr[i]);
    walls.length = 0; let x = 0; const spread = sq.openUntil > this.g.time ? FORM.wall.openSpread : 1;
    for (let i = 0; i < row.length; i++) {
      const m = row[i], pm = row[i - 1];
      if (pm) x += m.slot.role === 'wall' && pm.slot.role === 'wall' ? (m.radius + pm.radius + G.wall) * spread : Math.max(D.gap || G.front, m.radius + pm.radius + 0.6);
      m.slot.lat = x; m.slot.back = 0; if (m.slot.role === 'wall') walls.push(m);
    }
    for (const m of row) m.slot.lat -= x / 2;
    const base = row.length ? 0 : rg.length ? R.ranged : sg.length ? R.siege : R.support;
    for (let i = 0; i < rg.length; i++) { rg[i].slot.lat = (i - (rg.length - 1) / 2) * G.ranged; rg[i].slot.back = R.ranged - base + (rg[i].slot.role === 'overwatch' ? -G.stagger : i % 2 ? G.stagger : 0); } // (staggered in depth so one blast does not catch two; whoever is on overwatch stands a step forward of the others)
    for (let i = 0; i < sg.length; i++) { sg[i].slot.lat = (i - (sg.length - 1) / 2) * G.ranged + (rg.length % 2 ? G.ranged / 2 : 0); sg[i].slot.back = Math.max(0, R.siege - base); }
    for (let i = 0; i < sp.length; i++) { sp[i].slot.lat = (i - (sp.length - 1) / 2) * G.support + (sg.length || rg.length ? G.support * (sg.length ? -1 : 1) : 0); sp[i].slot.back = Math.max(0, R.support - base); }
  }
  pickLead(sq) { let best = null, bs = -1e9; for (const m of sq.members) { if (!m.alive) continue; const s = (m.goal ? -500 : 0) + (m.def.elite ? 100 : 0) + (m.slot && m.slot.sq === sq ? m.slot.lead : 0) * 10 + (m.def.cost || 1) * 0.1; if (s > bs) { bs = s; best = m; } } return best; }

  // ---------------------------------------------------------------- where a member belongs right now
  post(e, out) {
    const sq = e.squad, s = e.slot; if (!sq || !sq.tpl || sq.broken || !s || s.sq !== sq || sq.ax === undefined) return false;
    if (s.role === 'flank') { if (s.wx === undefined) return false; out.x = s.wx; out.z = s.wz; return true; }
    if (s.role === 'guard') return this._guardPt(e, sq, out);
    const fx = Math.sin(sq.fa), fz = Math.cos(sq.fa), lat = s.lat + (s.shift || 0); out.x = sq.ax + fz * lat - fx * s.back; out.z = sq.az - fx * lat - fz * s.back; return true; // (shift: a gun's step along its row to a place it can see from)
  }
  _guardPt(e, sq, out) {
    const s = e.slot, tg = sq.target && sq.target.alive !== false ? sq.target : this.g.player; let w = null;
    for (const m of sq.members) if (m !== e && m.alive && m.slot && m.slot.role === s.ward) { w = m; break; }
    if (!w && sq.leader && sq.leader !== e) w = sq.leader; if (!w) return false;
    const dx = tg.x - w.x, dz = tg.z - w.z, d = hyp(dx, dz) || 1, k = w.radius + FORM.guard.ahead, side = s.n ? (s.n % 2 ? 1 : -1) * FORM.guard.side : 0;
    out.x = w.x + (dx / d) * k - (dz / d) * side; out.z = w.z + (dz / d) * k + (dx / d) * side; e.tacWard = w; return true;
  }
  behindWall(e, out) { const sq = e.squad; if (!sq || !sq.tpl || sq.broken || sq.ax === undefined || !(sq.wallRow.length || this._hasFront(sq))) return false; out.x = sq.ax - Math.sin(sq.fa) * FORM.rows.ranged; out.z = sq.az - Math.cos(sq.fa) * FORM.rows.ranged; return true; }
  _hasFront(sq) { for (const m of sq.members) if (m.alive && m.slot && m.slot.role === 'front') return true; return false; }
  screenPoint(e, out) { const sq = e && (e.tpl !== undefined ? e : e.squad); if (!sq || sq.tpl !== 'pack' || sq.broken || sq.ax === undefined) return false; out.x = sq.ax + Math.sin(sq.fa) * 6; out.z = sq.az + Math.cos(sq.fa) * 6; return true; }
  mayAct(e) { return !(e.watching || e.holdFire > this.g.time); }

  // One member's decision (tactics._think, on its timer). late: the second ask, after the ground rules (high ground, cover) passed.
  decide(e, sq, set, tgt, dist, late) {
    const s = e.slot, D = sq.def, g = this.g; if (!s || s.sq !== sq || sq.ax === undefined || e.deployed || s.role === 'screen') return false;
    if (s.role === 'flank') { const H = sq.hunt; if (!H || H.phase !== 'split' || s.wx === undefined) return false; set('flank', s.wx, s.wz, 0.9, 2.2); return true; }
    if (D.shape === 'hunt') return false;
    if (D.high && !late && (s.role === 'ranged' || s.role === 'overwatch')) return false; // a nest takes a deck if one is in reach (tactics: high ground)
    if (!this.post(e, _p)) return false;
    let x = _p.x, z = _p.z; const W = g.world, now = g.time;
    if (s.role === 'guard') { // into the line of fire when its ward is being aimed at
      const pl = g.player, w = e.tacWard;
      if (tgt === pl && w && now > (e._hopAt || 0) && Math.abs(angDiff(pl.aim, Math.atan2(w.x - pl.x, w.z - pl.z))) < 0.12) { const ox = x - e.x, oz = z - e.z, o = hyp(ox, oz); if (o > 1.3) { e._hopAt = now + 2.5; e.kx += (ox / o) * FORM.guard.hop; e.kz += (oz / o) * FORM.guard.hop; this.stats.hops++; this._say(sq, e.x, e.z, ['Mind the chef!', 'COVERING'], 'hop', 5); } }
      set('guard', x, z, FORM.guard.w, 0.9, 0.6); return true;
    }
    if (s.role === 'support' && W.los(x, z, tgt.x, tgt.z)) { // out of sight where it can be: right behind the biggest friend in front of it
      let best = null, br = 0; for (const m of sq.members) if (m !== e && m.alive && m.slot && (m.slot.role === 'wall' || m.slot.role === 'front' || m.slot.role === 'guard') && m.radius > br) { br = m.radius; best = m; }
      if (best) { const dx = best.x - tgt.x, dz = best.z - tgt.z, d = hyp(dx, dz) || 1, hx = best.x + (dx / d) * (best.radius + e.radius + 1.6), hz = best.z + (dz / d) * (best.radius + e.radius + 1.6); if (hyp(hx - x, hz - z) < 5) { x = hx; z = hz; } } // (only a friend that is standing near its place: it does not follow one that has run forward)
    }
    // a straight-shooter whose place has no line to the target takes a step along its row to one that has (looked for now and then, not every time)
    if ((s.role === 'ranged' || s.role === 'overwatch') && sq.fstate !== 'march' && now >= (s.shiftT || 0)) {
      s.shiftT = now + 1.6; const rx = Math.cos(sq.fa), rz = -Math.sin(sq.fa), bx = x - rx * (s.shift || 0), bz = z - rz * (s.shift || 0); let pick = 0;
      for (const k of FORM.sight) { const cx = bx + rx * k, cz = bz + rz * k; if (W.inside(cx, cz) && W.los(cx, cz, tgt.x, tgt.z)) { pick = k; break; } }
      if (pick !== (s.shift || 0)) { s.shift = pick; x = bx + rx * pick; z = bz + rz * pick; }
    }
    const off = hyp(x - e.x, z - e.z), F = FORM.w, march = sq.fstate === 'march';
    // walking at its slot and getting no nearer (something solid in the way that a straight line does not see): it goes its own way a moment
    if (now < (e._freeT || 0)) { set('free', e.x, e.z, 0, 99, 0); return true; }
    if (off > 2.4 && hyp(e.x - (e._fx ?? 1e9), e.z - (e._fz ?? 1e9)) < 0.45 && !e.mv && !(e.stunT > 0) && !(e.slowT > 0)) { if ((e._fn = (e._fn || 0) + 1) >= 3) { e._fn = 0; e._freeT = now + 1.4; const s2 = e.strafe || 1; e.kx += Math.cos(sq.fa) * s2 * 7; e.kz -= Math.sin(sq.fa) * s2 * 7; set('free', e.x, e.z, 0, 99, 0); return true; } } else e._fn = 0;
    e._fx = e.x; e._fz = e.z;
    set('form', x, z, march ? (off > FORM.lag ? F.catchUp : F.march) : F.hold, 0.55, march ? 0 : F.stay);
    return true;
  }
  // every hostile, on its think timer: a plate-bearer that swings its plate has opened itself
  each(e) {
    if (e.def.ai === 'shield' && e.qKind === 'bash' && e.qcd > 3.7 && !(e._bashAt > this.g.time - 3)) { const now = this.g.time; e._bashAt = now; e.plateOffT = now + FORM.bash.open; this.stats.bash++; this._say(e.squad, e.x, e.z, ['Tray down!', 'PLATE OPEN'], 'bash' + (e.squad ? '' : e.t), 3); }
  }

  // ---------------------------------------------------------------- the squad's own timer
  _seat(sq, tg) {
    let cx = 0, cz = 0, n = 0, ax = 0, az = 0, an = 0;
    for (const m of sq.members) { if (!m.alive) continue; cx += m.x; cz += m.z; n++; const s = m.slot; if (s && s.back < 0.5 && s.role !== 'guard' && s.role !== 'flank') { ax += m.x; az += m.z; an++; } }
    if (!n) return; if (an) { sq.ax = ax / an; sq.az = az / an; } else { sq.ax = cx / n; sq.az = cz / n; }
    sq.fa = Math.atan2(tg.x - sq.ax, tg.z - sq.az);
  }
  _state(sq, st) { sq.fstate = st; sq.stT = 0; if (st === 'hold' && !sq.pulsed) { sq.pulsed = true; this._pulse(sq); } }
  // a short "formed" pulse: a ring under each member in the flag's colour and one round the whole formation
  _pulse(sq) {
    const g = this.g, c = this.flagCol; let n = 0;
    for (const m of sq.members) if (m.alive && n++ < 8) g.fx.ring(m.x, m.z, m.radius + 0.2, m.radius + 1.4, 0.55, c, 2.2, 0.12);
    if (sq.ax !== undefined) g.fx.ring(sq.ax, sq.az, 1.5, 7.5, 0.7, c, 1.6, 0.12);
    this._horn('form');
  }
  _lock(sq, d) {
    const g = this.g, WL = FORM.wall; this._state(sq, 'locked'); this.stats.locks++;
    if (d > WL.nearD) this.stats.lockFar = (this.stats.lockFar || 0) + 1; else this.stats.lockNear = (this.stats.lockNear || 0) + 1;
    sq.raisedT = g.time + WL.raiseT; sq.pulsed = true; this._horn('lock'); if (g.audio && g.audio.playAt) { try { g.audio.playAt('clank', sq.ax, sq.az, { vol: 0.5 }); } catch (e) { /* no clank sound */ } }
    this._say(sq, sq.ax, sq.az, ['Trays together!', 'WALL LOCKED'], 'lock', 4);
    for (const m of sq.wallRow) if (m.alive) g.fx.ring(m.x, m.z, m.radius + 1.6, m.radius + 0.3, 0.4, Theme.idx ? 0xff3ad0 : 0xc9a8ff, 2);
    this._pulse(sq);
  }
  _meet(sq, tg) {
    const g = this.g, pl = g.player, d = hyp(sq.cx - pl.x, sq.cz - pl.z); if (d > 40 || (d > 22 && !g.world.los(sq.cx, sq.cz, pl.x, pl.z))) return;
    sq.met = true; const id = sq.tpl, D = sq.def, first = !this.stats.met[id]; this.stats.met[id] = (this.stats.met[id] || 0) + 1;
    const L = sq.leader || sq.members[0], vIdx = this._variantOf(sq);
    if (L) { g.floatText(L.x, 5.4, L.z, P(D.name), 'warn'); g.floatText(L.x, 4.5, L.z, P(STD_META[vIdx].title), 'info'); }
    if (first && (id === this.teach || !SEEN.has(id))) { SEEN.add(id); g.banner(D.hint, 'info', 5.5, 'safe'); this.stats.hints = (this.stats.hints || 0) + 1; }
    this._horn('form');
  }
  think(sq, tg, dt) {
    const g = this.g, W = g.world, D = sq.def, ms = sq.members, now = g.time;
    if (sq.broken) { if (now >= sq.brokenUntil) this._reform(sq, tg); return; }
    const m0 = ms[0]; if (m0.post && (m0.post.asleep || m0.post.returning)) { sq.ax = undefined; this._rest(sq); return; }
    if (!sq.led && now - (sq.born || 0) > 1.2 && sq.leader && sq.leader.state === 'fight' && !this.waiting(sq)) { // the first leader is the sturdy one (the number is cmb-armour's: data/tough.js `lead`); a planned squad waits until its entrance has let everyone out, so the flag (and an elite's kit) goes to who it was meant for
      sq.led = true; const L = sq.leader, k0 = TOUGH.off ? 1 : TOUGH.lead ?? FORM.leader.hull, k = Math.max(1, k0 / ((!ARMOUR.off && ARMOUR.hull[String(L.type).replace(/^x_/, '')]) || 1)); if (!L.def.elite && !L.def.mini && !L.isBoss && k > 1.001) { L.maxHp *= k; L.hp *= k; } // (no stacking: a kind armour.js already raised ends at the larger of the two raises, not their product)
      if (!L._leadDmg && !L.def.mini && !L.isBoss) { L._leadDmg = true; L.dmgMul *= FORM.leader.dmg || 1.28; }
      if (L.def.elite && !L.mini && !L.isBoss && FORM.leader.mid && !bossFight(g) && !(g.leanMend && g.leanMend())) { /* (never while a boss fight is on, nor in the last stretch before one: a mid-boss does not stack on a boss) */ this.stats.mid = (this.stats.mid || 0) + (attachMid(L) ? 1 : 0); } // seam (boss-fights): an elite anchoring a formation fights as a mid-boss (miniboss.js attachMid: two phases, a stagger meter)
    }
    if (sq.ax === undefined) { this._seat(sq, tg); if (sq.ax === undefined) return; }
    if (!sq.met) this._meet(sq, tg);
    sq.stT += dt;
    if (D.shape === 'hunt') { this._hunt(sq, tg, dt); this._buffs(sq); this._order(sq, tg, now); return; }
    const dx = tg.x - sq.ax, dz = tg.z - sq.az, d = hyp(dx, dz) || 1, st = sq.fstate;
    const da = angDiff(sq.fa, Math.atan2(dx, dz)), rate = (D.shape === 'wall' ? FORM.turn.wall : FORM.turn.other) * dt;
    sq.fa += clamp(da, -rate, rate); sq.off = Math.abs(da);
    let lag = 0, cx = 0, cz = 0, n = 0;
    for (const m of ms) { const s = m.slot; if (!s || s.role === 'guard' || s.role === 'flank' || !m.alive) continue; cx += m.x; cz += m.z; n++; if (s.back < 0.5 && !m.mv && !(m.stunT > 0) && !(m.exposeT > 0) && this.post(m, _p)) { const o = hyp(_p.x - m.x, _p.z - m.z); if (o > lag) lag = o; } }
    if (n && hyp(cx / n - sq.ax, cz / n - sq.az) > FORM.reseat) { this._seat(sq, tg); this._state(sq, 'march'); return; }
    sq.lag = lag;
    const los = W.los(sq.ax, sq.az, tg.x, tg.z);
    let sp = 0;
    if (st === 'push') sp = d > 3.5 ? FORM.wall.pushSpeed : 0;
    else if (st === 'tell') sp = 0;
    else if (st === 'locked') sp = los && d > D.range + 1.2 ? D.speed * FORM.wall.lockAdv : 0; // a locked wall walks in locked, slowly, until it is at its range
    else if (!los || d > D.range + 1.2) sp = D.speed;
    else if (d < D.near) sp = -D.speed * 0.8;
    if (sp > 0 && lag > FORM.lag && st !== 'push') sp *= 0.2; // the formation waits for its line
    if (sp) {
      let ux = (dx / d) * Math.sign(sp), uz = (dz / d) * Math.sign(sp); const step = Math.abs(sp) * dt;
      if (!los && sp > 0 && tg === g.player && g.flow && W.flowDir(g.flow, sq.ax, sq.az, _p)) { ux = _p.x; uz = _p.z; }
      const nx = sq.ax + ux * step, nz = sq.az + uz * step;
      if (W.inside(nx, nz) && W.rayHit(sq.ax, sq.az, ux, uz, step + 1.2) >= step + 1.1) { sq.ax = nx; sq.az = nz; }
      else if (sp > 0 && !los) { this._seat(sq, tg); } // its way is shut: the anchor goes back to its members, who find their own way round
    }
    const inRange = los && d <= D.range + 1.8, WL = FORM.wall;
    // a wall that first sees its target inside WL.lockAt stops, faces and locks there, before contact: the player meets a locked
    // wall, not one still forming (lock at range: stats.lockFar; a lock in the player's face: stats.lockNear)
    if (D.shape === 'wall' && (st === 'march' || st === 'hold') && los && d <= WL.lockAt && sq.wallRow.length >= 2 && sq.off < WL.lockOff && lag < FORM.lag + WL.lockLag + WL.lockSlack) { this._lock(sq, d); return; }
    if (st === 'march') { if (inRange) sq.inT = (sq.inT || 0) + dt; else sq.inT = 0; if (inRange && (lag < FORM.lag + 2 || sq.inT > FORM.holdAnyway)) { sq.inT = 0; this._state(sq, 'hold'); const L = sq.leader || m0; this._say(sq, L.x, L.z, D.name, 'name', 12); } }
    else if (st === 'hold') {
      if (!los || d > D.range + 7) this._state(sq, 'march');
      else if (D.shape === 'wall' && sq.stT > WL.lockIn && sq.off < WL.lockOff && lag < FORM.lag + WL.lockLag && sq.wallRow.length >= 2) this._lock(sq, d);
    } else if (st === 'locked') {
      if (sq.off > WL.turnBreak || !los || d > Math.max(D.range + 9, WL.lockAt + 4) || sq.wallRow.length < 2) { this._state(sq, 'hold'); if (sq.off > WL.turnBreak) this._say(sq, sq.ax, sq.az, ['Turn about!', 'FLANKED // TURNING'], 'turn', 4); }
      else if (sq.stT > WL.lockT && d > 4 && !(sq.openUntil > now)) this._pushTell(sq);
    } else if (st === 'tell') { if (sq.stT >= WL.pushTell) { this._state(sq, 'push'); this.stats.pushes++; } }
    else if (st === 'push') { if (sq.stT > WL.pushT || !los) this._state(sq, 'hold'); }
    if (D.shape === 'wall') this._wall(sq, now);
    for (const m of ms) if (m.def.ai === 'shield' && m.slot && m.slot.role === 'guard' && m.mcd !== undefined && m.mcd < 1.2) m.mcd = 1.2; // a bulwark on guard stays in front of its ward: no solo rush
    this._buffs(sq); this._watch(sq); this._combo(sq); this._order(sq, tg, now);
  }
  _startBannerCast(sq, vIdx, enrage) {
    const g = this.g, L = sq.leader; if (!L || !L.alive) return;
    if (sq.cast && sq.cast.h) sq.cast.h.cancel();
    const meta = STD_META[vIdx] || STD_META[0], col = this._stdCol(vIdx), T = enrage ? 1.35 : 1.1;
    const tKind = vIdx === 1 ? 'heal' : vIdx === 2 || vIdx === 5 ? 'wall' : vIdx === 4 ? 'sweep' : 'blast';
    const r = vIdx === 1 ? (enrage ? 13.5 : 9.5) : enrage ? 3.4 : 2.3;
    const h = tele(g).circle(L.x, L.z, r, T, tKind, L);
    sq.cast = { vIdx, enrage: !!enrage, t: 0, T, h };
    sq.raisedT = Math.max(sq.raisedT || 0, g.time + T + 1.8);
    L.tellT = Math.max(L.tellT || 0, T);
    if (L.mech) { L.mech.flash = 0.8; L.mech.emoT = 0.9; }
    this._horn(enrage ? 'enrage' : 'order');
    g.fx.ring(L.x, L.z, L.radius * 0.6, L.radius + (enrage ? 6.5 : 4.2), 0.5, col, 2.4, 0.24);
    this._say(sq, L.x, L.z, enrage ? meta.enrage : meta.cast, enrage ? 'enr' : 'cast', enrage ? 1 : 4.5, enrage ? 'crit' : 'warn');
  }
  _fireBanner(sq, L, vIdx, enrage, tg) {
    const g = this.g, now = g.time, col = this._stdCol(vIdx), testArena = !!(g.obj && g.obj.wave === 99);
    sq.orderT = now + (FORM.leader.orderT || 3.8) + (enrage ? 2 : 0);
    this.stats.orders = (this.stats.orders || 0) + 1;
    let rallied = 0;
    for (const m of sq.members) {
      if (!up(m)) continue;
      m.cmdUntil = sq.orderT;
      if (m !== L && m.cd > 0.3 && !m.watching && !(m.holdFire > now)) m.cd = Math.max(0.3, m.cd - (enrage ? 0.9 : 0.45));
      if (m !== L && rallied++ < 5) g.fx.beam(L.x, (L.gy || 0) + 3.4, L.z, m.x, (m.gy || 0) + 1.9, m.z, col, 0.11, 0.35, 2.2);
    }
    if (vIdx === 0) {
      if (testArena) return;
      const room = g.director ? g.director.room() : 15 - g.enemies.filter((o) => o.alive && !o.isBoss).length;
      if (enrage && !sq._dropDone && room > -1.5) {
        sq._dropDone = true;
        const rSq = this.plan('line'), pool = ['a_brawl', 'a_laser', 'a_lobber', 'grunt'], cnt = Math.min(4, Math.max(2, Math.round(room + 2)));
        for (let i = 0; i < cnt; i++) {
          const a = sq.fa + (i - (cnt - 1) / 2) * 0.65, p = g.world.freePoint(L.x - Math.sin(a) * 5.2, L.z - Math.cos(a) * 5.2, 0, 2);
          tele(g).circle(p.x, p.z, 2.1, 1.0, 'rush', null);
          g.fx.beam(p.x, 26, p.z, p.x, 0.2, p.z, col, 0.22, 0.45, 2.4);
          g.pending.push({ t: 0.95 + i * 0.08, type: pool[i % pool.length], x: p.x, z: p.z, entry: 'made', opts: { noDrop: false, called: true, soft: true, squad: rSq } });
        }
        g.audio.play('warn2', { vol: 0.55 });
      } else if (room >= 1 && (sq._callN || 0) < 3) {
        sq._callN = (sq._callN || 0) + 1;
        const kinds = g.tier >= 1 ? ['grunt', Math.random() < 0.5 ? 'a_laser' : 'a_lobber'] : ['grunt', 'drone'], n = room >= 2 ? 2 : 1;
        for (let i = 0; i < n; i++) {
          const p = g.world.freePoint(L.x + (i ? 3.2 : -3.2), L.z + rand(-2, 2), 0, 1.8);
          tele(g).circle(p.x, p.z, 1.9, 0.9, 'rush', null);
          g.fx.beam(p.x, 22, p.z, p.x, 0.2, p.z, col, 0.16, 0.38, 2.2);
          g.pending.push({ t: 0.88, type: kinds[i], x: p.x, z: p.z, entry: 'made', opts: { noDrop: false, called: true, soft: true } });
        }
      }
    } else if (vIdx === 1) {
      const r = enrage ? 13.5 : 9.5, share = enrage ? 0.36 : 0.18;
      g.fx.ring(L.x, L.z, 0.8, r, 0.45, col, 2.4, 0.2);
      for (const o of g.enemies) {
        if (!o.alive || o.isBoss || o.def.holo || hyp(o.x - L.x, o.z - L.z) > r) continue;
        o.hp = Math.min(o.maxHp, o.hp + o.maxHp * share);
        if (enrage) { o.slowT = 0; o.shredT = 0; }
        if (o.gd) { o.gd.v = Math.min(o.gd.max, o.gd.v + o.gd.max * (enrage ? 0.6 : 0.25)); if (enrage) o.guardDownT = 0; }
        g.fx.beam(L.x, (L.gy || 0) + 3.2, L.z, o.x, (o.gy || 0) + 1.8, o.z, col, 0.14, 0.4, 2.3);
      }
      g.audio.play('beep', { pitch: 1.35, vol: 0.35 });
    } else if (vIdx === 2) {
      const el = !!L.def.elite, cx = el ? tg.x + (tg.vx || 0) * 0.75 : tg.x, cz = el ? tg.z + (tg.vz || 0) * 0.75 : tg.z;
      let live = 0; for (const o of g.enemies) if (o.alive && o.def.arch === 'snare') live++;
      if (enrage) {
        const n = 7, gap = (Math.random() * n) | 0;
        for (let i = 0; i < n; i++) {
          if (i === gap) continue;
          const a = (i / n) * 6.283;
          let px = cx + Math.sin(a) * 5.6, pz = cz + Math.cos(a) * 5.6;
          for (const k of [0, 0.45, -0.45, 0.9, -0.9]) { const sx = Math.sin(a + k), sz = Math.cos(a + k); if (g.world.inside(cx + sx * 5.6, cz + sz * 5.6) && g.world.rayHit(cx, cz, sx, sz, 6.2) >= 5.9) { px = cx + sx * 5.6; pz = cz + sz * 5.6; break; } }
          g.fx.beam(L.x, (L.gy || 0) + 3.2, L.z, px, 0.4, pz, col, 0.1, 0.3, 2.2);
          g.fx.ring(px, pz, 0.4, 2.4, 0.4, col, 1.9, 0.12);
          if (!testArena && live < 10) { live++; g.pending.push({ t: 0.08, type: 'a_snare', x: px, z: pz, entry: 'made', opts: { noDrop: true, plain: true, called: true, dmgMul: L.dmgMul / (1 + g.tier * 0.06) } }); }
          else if (g.zones) g.zones.add({ x: px, z: pz, r: 2.5, t: 4.0, type: 'snare', team: 1 });
        }
        if (el && g.zones) g.zones.add({ x: cx, z: cz, r: 3.0, t: 3.6, type: 'slow', team: 1 });
      } else {
        const rSn = el ? 2.8 : 4.7, span = el ? 0.48 : 1.15;
        for (let i = -1; i <= 1; i++) {
          const a = Math.atan2(cx - L.x, cz - L.z) + i * span;
          let px = cx + Math.sin(a) * rSn, pz = cz + Math.cos(a) * rSn;
          for (const k of [0, 0.5, -0.5, 1.0, -1.0]) { const sx = Math.sin(a + k), sz = Math.cos(a + k); if (g.world.inside(cx + sx * rSn, cz + sz * rSn) && g.world.rayHit(cx, cz, sx, sz, rSn + 0.6) >= rSn + 0.3) { px = cx + sx * rSn; pz = cz + sz * rSn; break; } }
          g.fx.beam(L.x, (L.gy || 0) + 3.2, L.z, px, 0.4, pz, col, 0.09, 0.28, 2.1);
          if (!testArena && live < 8) { live++; g.pending.push({ t: 0.08, type: 'a_snare', x: px, z: pz, entry: 'made', opts: { noDrop: true, plain: true, called: true, dmgMul: L.dmgMul / (1 + g.tier * 0.06) } }); }
          else if (g.zones && i === 0) g.zones.add({ x: px, z: pz, r: 2.8, t: 3.4, type: 'snare', team: 1 });
        }
      }
      g.audio.play('mortar', { vol: 0.5, pitch: 1.35 });
    } else if (vIdx === 3) {
      const el = !!L.def.elite, cx = el ? tg.x + (tg.vx || 0) * 0.5 : tg.x, cz = el ? tg.z + (tg.vz || 0) * 0.5 : tg.z, baseA = Math.atan2(cx - L.x, cz - L.z);
      if (enrage) {
        for (const off of [-0.62, 0.62]) {
          const a = baseA + off, sx = Math.sin(a), sz = Math.cos(a);
          mvKit.sched(g, { shape: 'l', x: cx - sx * 12, z: cz - sz * 12, a, len: 24, wid: 3.7, t: 1.25, dmg: 32, push: 8, src: L, kind: 'blast', sound: 'cannon' });
        }
        for (let i = 0; i < 4; i++) {
          const a = baseA + i * 1.5708, x = cx + Math.sin(a) * 6.2, z = cz + Math.cos(a) * 6.2;
          mvKit.sched(g, { shape: 'c', x, z, r: 3.3, t: 1.42, dmg: 29, boom: true, wreck: 160, src: L, keep: true });
        }
      } else if (el) {
        const sx = Math.sin(baseA), sz = Math.cos(baseA);
        for (let i = 0; i < 4; i++) {
          const u = -3.5 + i * 3.8, x = cx + sx * u, z = cz + sz * u;
          g.fx.beam(x, 22, z, x, 0.4, z, col, 0.08, 0.3, 2);
          mvKit.sched(g, { shape: 'c', x, z, r: 3.2, t: 0.95 + i * 0.16, dmg: 27, boom: true, wreck: 150, src: L, keep: true });
        }
      } else {
        for (let i = 0; i < 4; i++) {
          const a = baseA + 0.78 + i * 1.5708, x = cx + Math.sin(a) * 4.8, z = cz + Math.cos(a) * 4.8;
          g.fx.beam(x, 22, z, x, 0.4, z, col, 0.08, 0.3, 2);
          mvKit.sched(g, { shape: 'c', x, z, r: 3.1, t: 0.95 + i * 0.14, dmg: 27, boom: true, wreck: 150, src: L, keep: true });
        }
      }
      g.audio.play('mortar', { vol: 0.6, pitch: 0.95 });
    } else if (vIdx === 4) {
      if (enrage) {
        if (sq.prism) for (const h of sq.prism.hs) if (h) h.cancel();
        const a0 = Math.atan2(tg.x - L.x, tg.z - L.z) + 0.42, hs = [];
        for (let i = 0; i < 4; i++) { const h = tele(g).lane(L.x, L.z, a0 + i * 1.5708, 19, 1.45, 4.0, 'sweep', L); h.full = true; hs.push(h); }
        sq.prism = { t: 0, T: 4.0, a: a0, tk: 0, hs };
        g.audio.play('rail', { vol: 0.65, pitch: 1.25 });
      } else {
        if (sq.bLaser && sq.bLaser.h) sq.bLaser.h.cancel();
        const c = Math.atan2(tg.x - L.x, tg.z - L.z), dir = L.strafe || 1, h = tele(g).lane(L.x, L.z, c - dir * 0.52, 24, 1.5, 1.15, 'sweep', L);
        h.full = true;
        sq.bLaser = { t: 0, T: 1.15, c, dir, tk: 0, h };
        g.audio.play('rail', { vol: 0.5, pitch: 1.4 });
      }
    } else {
      const r = enrage ? 16 : 13, dur = enrage ? 6.0 : 4.5, ak = enrage ? 0.56 : 0.68;
      g.fx.ring(L.x, L.z, 0.8, r, 0.45, col, 2.4, 0.22);
      for (const o of g.enemies) {
        if (!o.alive || o.isBoss || o.def.holo || hyp(o.x - L.x, o.z - L.z) > r) continue;
        o._aegisUntil = now + dur; o._aegisK = ak;
        if (o.gd) { o.gd.v = Math.min(o.gd.max, o.gd.v + o.gd.max * (enrage ? 0.55 : 0.25)); if (enrage) o.guardDownT = 0; }
        if (enrage && o.role === 'front' && !(o.slot && o.slot.role === 'wall')) { o._rushT = Math.max(o._rushT || 0, 4.2); if (o.mcd !== undefined && o.mcd > 0.28) o.mcd = 0.28; }
      }
      g.audio.play('shield', { vol: 0.6, pitch: enrage ? 0.85 : 1.05 });
    }
  }
  _order(sq, tg, now) {
    const L = sq.leader, FL = FORM.leader, st = sq.fstate;
    if (!L || !up(L) || sq.broken || sq.cast) return;
    const engaged = st === 'hold' || st === 'locked' || st === 'push' || (sq.def && sq.def.shape === 'hunt' && sq.hunt && sq.hunt.phase === 'strike');
    if (!engaged || !tg || hyp(tg.x - L.x, tg.z - L.z) > 32) return;
    if (!sq.orderAt) { sq.orderAt = now + 2.8 + (sq.id % 3) * 0.9; return; }
    if (now < sq.orderAt) return;
    sq.orderAt = now + (FL.orderEvery || 8.5) * (L._enraged ? 0.78 : 1);
    this._startBannerCast(sq, this._variantOf(sq), false);
  }
  _rest(sq) { this._endBannerFx(sq); if (sq.links) sq.links.length = 0; for (const m of sq.members) { m.braced = false; m.linkN = 0; m.watching = false; this._unbuff(m); } }
  // the push: a marked strip in front of the wall, a shove on whoever is still in it, then the wall walks forward unbraced
  _pushTell(sq) {
    const g = this.g, WL = FORM.wall, row = sq.wallRow, src = row[(row.length / 2) | 0] || sq.leader; if (!src) return;
    const wid = Math.abs(row[row.length - 1].slot.lat - row[0].slot.lat) + 3.2, fx = Math.sin(sq.fa), fz = Math.cos(sq.fa);
    mvKit.sched(g, { shape: 'l', x: sq.ax + fx * 0.6, z: sq.az + fz * 0.6, a: sq.fa, len: WL.pushReach, wid, t: WL.pushTell, dmg: WL.pushDmg, push: WL.pushShove, src, kind: 'wall', sound: 'dash' });
    this._state(sq, 'tell'); this._horn('push'); this._say(sq, sq.ax, sq.az, ['Forward, all together!', 'WALL ADVANCING'], 'push', 3);
  }
  _linked(a, b, now) { return up(a) && up(b) && !(a.plateOffT > now) && !(b.plateOffT > now) && !(a.guardDownT > now) && !(b.guardDownT > now) && !(a.exposeT > 0) && !(b.exposeT > 0) && hyp(a.x - b.x, a.z - b.z) <= FORM.wall.link; }
  _wall(sq, now) {
    const WL = FORM.wall, row = sq.wallRow, K = sq.links, st = sq.fstate; K.length = 0;
    const tg = sq.target && sq.target.alive !== false ? sq.target : this.g.player;
    for (const m of row) { m.linkN = 0; m.braced = false; if (m.mcd !== undefined && m.mcd < 1.2) m.mcd = 1.2; if ((st === 'locked' || st === 'tell') && m.qcd !== undefined && m.qcd < 0.8 && hyp(tg.x - m.x, tg.z - m.z) > WL.bashIn + m.radius) m.qcd = 0.8; } // (in a wall the bearers keep their place: the wall's own push stands in for each one's solo rush; a locked wall only swings a plate at someone in its face, so it stays closed against fire from range)
    const open = sq.openUntil > now;
    if (!open) for (let i = 0; i + 1 < row.length; i++) { const a = row[i], b = row[i + 1]; if (this._linked(a, b, now)) { K.push(a, b); a.linkN++; b.linkN++; } }
    if (st === 'locked' || st === 'tell') for (const m of row) m.braced = up(m) && !(m.plateOffT > now) && !open;
    // the straight-shooters behind a closed wall wait; now and then the wall opens for their volley and closes again
    let shooters = 0; for (const m of sq.members) if (m.alive && m.slot && (m.slot.role === 'ranged' || m.slot.role === 'overwatch') && !m.watching) { shooters++; if (!open && K.length) { m.holdFire = now + 0.7; if (m.cd < 0.7) m.cd = 0.7; } }
    if (sq.wasOpen && !open) { sq.wasOpen = false; this.assign(sq); }
    if (st === 'locked' && shooters && K.length && !open) {
      if (!sq.nextOpen) sq.nextOpen = now + WL.openEvery * 0.5;
      else if (now >= sq.nextOpen) {
        sq.nextOpen = now + WL.openEvery; sq.openUntil = now + WL.openT; sq.wasOpen = true; K.length = 0; this.stats.opens++; this.assign(sq);
        for (const m of row) { m.braced = false; m.linkN = 0; }
        let i = 0; for (const m of sq.members) if (m.alive && m.slot && (m.slot.role === 'ranged' || m.slot.role === 'overwatch') && !m.watching) { m.holdFire = 0; m.cd = Math.min(m.cd, 0.3 + 0.25 * i++); }
        this._horn('open'); this._say(sq, sq.ax, sq.az, ['Trays apart!', 'WALL OPEN // VOLLEY'], 'open', 3);
      }
    }
  }
  // a pair that splits to both sides of its target, closes together, then swaps sides
  _hunt(sq, tg, dt) {
    const F = FORM.hunt, W = this.g.world, H = sq.hunt || (sq.hunt = { phase: 'split', t: 0, swap: 1, ux: undefined, uz: 0 }); H.t += dt;
    if (H.phase === 'split') {
      if (H.ux === undefined) { const dx = tg.x - sq.cx, dz = tg.z - sq.cz, d = hyp(dx, dz) || 1; H.ux = dx / d; H.uz = dz / d; }
      let there = 0, n = 0;
      for (const m of sq.members) {
        const s = m.slot; if (!s || s.role !== 'flank' || !m.alive) continue; n++;
        const side = (s.n % 2 ? -1 : 1) * H.swap; let x = tg.x, z = tg.z, got = false;
        for (let k = F.side; k >= 4; k -= 2) {
          const px = tg.x - H.uz * side * k, pz = tg.z + H.ux * side * k;
          if (!W.inside(px, pz)) continue;
          if (!got) { x = px; z = pz; got = true; }
          if (W.los(tg.x, tg.z, px, pz) && W.los(m.x, m.z, px, pz)) { x = px; z = pz; break; }
        }
        s.wx = x; s.wz = z; if (hyp(m.x - x, m.z - z) < F.near) there++;
      }
      if ((n && there === n) || H.t > F.T) { H.phase = 'strike'; H.t = 0; this._horn('pincer'); const L = sq.leader || sq.members[0]; if (L) this._say(sq, L.x, L.z, ['Now, both of us!', 'PINCER'], 'pincer', 3); for (const m of sq.members) if (m.alive && m.mech) m.mech.flash = 0.6; }
      sq.fstate = 'march';
    } else { sq.fstate = 'push'; if (H.t > F.strike) { H.phase = 'split'; H.t = 0; H.swap = -H.swap; H.ux = undefined; } }
    sq.ax = sq.cx; sq.az = sq.cz; sq.fa = Math.atan2(tg.x - sq.cx, tg.z - sq.cz);
  }

  // ---------------------------------------------------------------- synergy
  _unbuff(m) { if (m.buffTo) { const t = m.buffTo; if (t.buffBy === m) { t.buffBy = null; t.wardK = 1; if (t.hasteBy === m) { t.spdK = 1; t.hasteBy = null; } } m.buffTo = null; } }
  // a support's link: one beam to the squad-mate that needs it most, while it can see it
  _buffs(sq) {
    const B = FORM.buff, W = this.g.world, dt = 0.5;
    for (const m of sq.members) {
      const s = m.slot; if (!s || s.role !== 'support' || m.def.ai === 'medic' || m.def.ai === 'a_jam' || m.def.ai === 'a_decoy') continue; // a mender already shows its own beam (enemies.js); a jammer / decoy in the back row does its own trick (roles.js), no beam
      if (!up(m)) { this._unbuff(m); continue; }
      const kind = m.type === 'a_conduct' ? 'haste' : m.type === 'a_relink' || m.type === 'a_miner' || m.type === 'a_trapper' ? 'ward' : 'heal';
      let t = m.buffTo;
      if (t && (!t.alive || hyp(t.x - m.x, t.z - m.z) > B.reach || !W.los(m.x, m.z, t.x, t.z))) { if (t.alive) { this.stats.linkCut++; this._say(sq, t.x, t.z, ['Ribbon snapped!', 'LINK BROKEN'], 'cut', 3); } this._unbuff(m); t = null; }
      if (!t) { let bs = -1; for (const o of sq.members) { if (o === m || !o.alive || o.buffBy || hyp(o.x - m.x, o.z - m.z) > B.reach || !W.los(m.x, m.z, o.x, o.z)) continue; const sc = (o === sq.leader ? 2 : 0) + (o.slot && (o.slot.role === 'wall' || o.slot.role === 'front' || o.slot.role === 'guard') ? 1 : 0) + (1 - o.hp / o.maxHp); if (sc > bs) { bs = sc; t = o; } } if (t) { m.buffTo = t; m.buffKind = kind; t.buffBy = m; } }
      if (!t) continue;
      if (kind === 'haste') { t.spdK = B.haste; t.hasteBy = m; if (t.cd > 0.2) t.cd -= dt * (B.hasteCd - 1); }
      else if (kind === 'ward') t.wardK = B.ward;
      else if (t.hp < t.maxHp) t.hp = Math.min(t.maxHp, t.hp + t.maxHp * B.heal * dt);
    }
  }
  // damage taken by a squad member (Enemy.takeDamage asks: cmb-armour's seam)
  intake(e, d) {
    if (e.wardK && e.wardK !== 1 && e.buffBy && e.buffBy.alive) d *= e.wardK;
    if ((e._aegisUntil || 0) > this.g.time) d *= e._aegisK || 0.68;
    return d;
  }
  // overwatch: one member holds its turn while the player is in reach and in sight
  _watch(sq) {
    const g = this.g, pl = g.player, Wt = FORM.watch, now = g.time;
    for (const m of sq.members) {
      const s = m.slot; if (!s || s.role !== 'overwatch') continue;
      const on = up(m) && m.los && pl.alive && now >= (m._owCd || 0) && hyp(pl.x - m.x, pl.z - m.z) < Wt.r && !m.mv;
      if (on && !m.watching) this._say(sq, m.x, m.z, ['Watching you…', 'OVERWATCH SET'], 'watch' + s.n, 8);
      m.watching = on; if (on) { if (m.cd < 1) m.cd = 1; if (m.mcd !== undefined && m.mcd < 1) m.mcd = 1; }
    }
  }
  _punish(why) {
    const g = this.g, pl = g.player, Wt = FORM.watch, now = g.time; let best = null, bd = 1e9;
    for (const sq of this.T.all) { if (!sq.tpl || sq.broken) continue; for (const m of sq.members) if (m.watching && m.alive) { const d = hyp(pl.x - m.x, pl.z - m.z); if (d < bd) { bd = d; best = m; } } }
    if (!best || now < (this.owNext || 0)) return;
    this.owNext = now + 1.2; best._owCd = now + Wt.cd; best.watching = false; this.stats.watch++;
    const dash = pl.stats && pl.stats.dash, lead = why === 'dash' && dash ? dash.speed * Math.max(0, pl.dashT) * 0.7 : 0;
    const a = Math.atan2(pl.x + (pl.dashX || 0) * lead - best.x, pl.z + (pl.dashZ || 0) * lead - best.z);
    mvKit.sched(g, { shape: 'l', x: best.x, z: best.z, a, len: Wt.len, wid: Wt.wid, t: Wt.wind, dmg: Wt.dmg, push: Wt.shove, src: best, kind: 'rush', sound: 'eshot' });
    best.aim = best.heading = a; best.tellT = Math.max(best.tellT || 0, Wt.wind); if (best.mech) best.mech.flash = 0.7;
    this._say(best.squad, best.x, best.z, ['Caught you hurrying!', 'OVERWATCH'], 'ow', 1.5);
  }
  // a squad-mate's siege mark gets a slow field laid under it
  // a bearer's plate knocked off for sec seconds (a dash here; a Ram shell or a harpoon via tactics.breach): its links drop at once
  breach(e, sec) { if (!e || !e.alive) return false; const now = this.g.time; e.plateOffT = Math.max(e.plateOffT || 0, now + sec); const sq = e.squad; if (sq && e.linkN > 0) this._wallBreak(sq, e); this.stats.breach = (this.stats.breach || 0) + 1; return true; }
  onSiege(e, x, z, r, T) { // T: seconds until the strike lands (roles.js); the field lasts at least that long and a second past it
    const sq = e && e.squad, g = this.g, C = FORM.combo, now = g.time; if (!sq || !sq.tpl || sq.broken || now < (sq.comboAt || 0) || !g.zones) return false;
    let h = null; for (const m of sq.members) if (m !== e && up(m) && m.slot && (m.slot.role === 'support' || m.slot.role === 'guard' || m.slot.role === 'wall')) { h = m; if (m.slot.role === 'support') break; }
    if (!h) return false;
    sq.comboAt = now + C.every; this.stats.combo++;
    let zx = x, zz = z; const pl = g.player;
    if (!h.def.elite && pl && pl.alive && hyp(zx - pl.x, zz - pl.z) < 2.4) {
      const a0 = Math.atan2(pl.x - h.x, pl.z - h.z) + (h.strafe || 1) * 1.25;
      zx = pl.x + Math.sin(a0) * 4.5; zz = pl.z + Math.cos(a0) * 4.5;
      for (const k of [0, 0.6, -0.6, 1.2, -1.2]) { const cx = pl.x + Math.sin(a0 + k) * 4.5, cz = pl.z + Math.cos(a0 + k) * 4.5; if (g.world.inside(cx, cz)) { zx = cx; zz = cz; break; } }
    }
    g.zones.add({ x: zx, z: zz, r: Math.min(C.slowR, (r || C.slowR) + 0.6), t: T > 0 ? Math.max(C.slowT, T + 1) : C.slowT, type: 'slow', team: 1 });
    g.fx.beam(h.x, 2.2, h.z, zx, 0.3, zz, Theme.idx ? 0x2ee6ff : 0xffc83a, 0.1, 0.35, 2); this._say(sq, zx, zz, ['Sticky floor!', 'SLOW FIELD'], 'combo', 4);
    return true;
  }
  _combo(sq) { const L = this.g._strikes; if (!L || !L.length) return; for (const o of L) if (o.shape === 'c' && !o._sq && o.t > 0.6 && o.src && o.src.squad === sq) { o._sq = 1; this.onSiege(o.src, o.x, o.z, o.r); } }

  // ---------------------------------------------------------------- the leader falls; a member falls
  fallen(sq, e, led) {
    const ms = sq.members; if (!ms.length) return;
    this._unbuff(e); for (const m of ms) if (m.buffTo === e) this._unbuff(m);
    if (sq.broken) return;
    if (led) return this._break(sq, e);
    if (!fitKinds(sq.tpl, ms.map(typeOf)).ok) { this.unmake(sq); sq.fitDone = false; sq.born = Math.min(sq.born || 0, this.g.time - FORM.fitAfter); return; } // no longer this formation: it may still be another
    this.assign(sq); this._say(sq, e.x, e.z, ['Close up!', 'CLOSE RANKS'], 'close', 4);
  }
  _break(sq, at) {
    this._endBannerFx(sq);
    const g = this.g, L = FORM.leader; sq.broken = true; sq.brokenUntil = g.time + L.brokenT; sq.fstate = 'broken'; sq.links.length = 0; sq.leader = null; sq.openUntil = 0; sq.orderT = 0; sq.raisedT = 0; this.stats.broken++;
    for (const m of sq.members) { m.braced = false; m.linkN = 0; m.watching = false; m.isLead = false; m.holdFire = 0; m.cmdUntil = 0; m._leadRate = 1; m._aegisUntil = 0; this._unbuff(m); if (m.alive) { m._mvBreak = true; control(m, 'open', L.stagger * rand(0.8, 1.25)); if (m.mech) m.mech.flash = 0.9; g.fx.icon && g.fx.icon('stun', m.x, 3.6, m.z); } }
    if (g.armour && g.armour.onLeaderDown) { try { g.armour.onLeaderDown(sq, at); } catch (err) { /* the reward is cmb-armour's */ } }
    g.floatText(at.x, 5, at.z, P(['Oh no! Who is in charge?', 'FORMATION BROKEN']), 'warn'); g.fx.ring(at.x, at.z, 0.8, 10, 0.55, Theme.idx ? 0xff3ad0 : 0xffc83a, 2.2); this._horn('broke');
  }
  _reform(sq, tg) {
    sq.broken = false; sq.reformed = true; const ms = sq.members;
    if (ms.length >= 2 && fitKinds(sq.tpl, ms.map(typeOf)).ok) { this.assign(sq); this.T._lead(sq); this._seat(sq, tg); this._state(sq, 'march'); sq.raisedT = this.g.time + 2.2; this.stats.reformed++; const L = sq.leader || ms[0]; if (L && L.mech) { L.mech.sq = -0.14; L.mech.flash = 0.55; } this._say(sq, L.x, L.z, ['Back in step!', 'REFORMED'], 'reform', 3); this._horn('form'); }
    else { this.unmake(sq); sq.fitDone = false; this.T._lead(sq); }
  }

  // ---------------------------------------------------------------- straight shots and the wall (combat.js, Battle.hitscan)
  // Where a shot from (x, z) along (dx, dz) meets a linked wall from its front, within maxT. Returns the shared { t, e } or null.
  wallHit(x, z, dx, dz, maxT) {
    const all = this.T.all, now = this.g.time; let best = null, bt = maxT;
    for (let k = 0; k < all.length; k++) {
      const sq = all[k], K = sq.links; if (!K || !K.length || sq.broken) continue;
      if (dx * Math.sin(sq.fa) + dz * Math.cos(sq.fa) > -0.15) continue; // only from the front
      for (let i = 0; i < K.length; i += 2) {
        const a = K[i], b = K[i + 1]; if (!this._linked(a, b, now)) continue;
        const sx = b.x - a.x, sz = b.z - a.z, den = dx * sz - dz * sx; if (den > -1e-6 && den < 1e-6) continue;
        const t = ((a.x - x) * sz - (a.z - z) * sx) / den, u = ((a.x - x) * dz - (a.z - z) * dx) / den;
        if (t >= 0 && t < bt && u >= 0 && u <= 1) { bt = t; best = u < 0.5 ? a : b; }
      }
    }
    if (!best) return null;
    this.stats.blocked++; this.hit.t = bt; this.hit.e = best; return this.hit;
  }
  // the same as a length (cmb-roles: aim lines and lanes cut short by a wall)
  wallLen(x, z, dx, dz, max) { const h = this.wallHit(x, z, dx, dz, max); if (!h) return max; this.stats.blocked--; return h.t; }
  // cmb-armour: a bearer's guard has just broken. Its links go at once and the wall has a gap until the guard is raised again.
  onGuardBreak(e) {
    const sq = e.squad; if (!sq || !sq.tpl || !sq.links) return; const had = e.linkN > 0; e.linkN = 0; e.braced = false;
    for (let i = sq.links.length - 2; i >= 0; i -= 2) if (sq.links[i] === e || sq.links[i + 1] === e) sq.links.splice(i, 2);
    if (had) this._wallBreak(sq, e);
  }
  _wallBreak(sq, e) { this.stats.wallBreaks = (this.stats.wallBreaks || 0) + 1; const A = this.g.armour; if (A && A.onWallBreak) { try { A.onWallBreak(sq, e); } catch (err) { /* the reward is cmb-armour's */ } } }
  // cmb-armour: where a hurt back-liner falls back to
  fallback(e) { return this.behindWall(e, _q) ? { x: _q.x, z: _q.z } : null; }

  // ---------------------------------------------------------------- chargers, one lane at a time
  _chargers() {
    const g = this.g, es = g.enemies, now = g.time, C = FORM.charge, pl = g.player; let act = 0;
    for (let i = 0; i < es.length; i++) { const e = es[i]; if (e.alive && e.def.ai === 'charger' && (e.mv || e.state === 'wind' || e.state === 'charge')) act++; }
    if (act) { this.chNext = now + C.gap; if (this.chPick) { this.stats.charges++; this.chPick = null; } }
    const go = !act && now >= this.chNext; let next = null, bs = 1e9;
    if (go && this.chPick && this.chPick.alive && now - this.chAt < 1.6) next = this.chPick;
    for (let i = 0; i < es.length; i++) {
      const e = es[i]; if (!e.alive || e.def.ai !== 'charger' || e.mv || e.mcd === undefined || e.state !== 'fight') continue;
      const sq = e.squad; if (sq && sq.broken && act < 2) continue; // a broken squad has lost its turn-taking (the cap still holds)
      if (go && !next && !(e.exposeT > 0) && !(e.stunT > 0) && e.los) { const d = hyp(pl.x - e.x, pl.z - e.z); if (d > 7 && d < 30) { const s = e.mcd + (sq && sq.tpl === 'pack' && e.slot ? (e.slot.lat - (sq.chLat ?? -99) > 0.1 ? -20 : 0) : 0); if (s < bs) { bs = s; this._cand = e; } } }
      if (e !== next && e.mcd < C.hold) e.mcd = C.hold + rand(0.15);
    }
    if (go && !next && bs < 1e9) { next = this._cand; this.chPick = next; this.chAt = now; const sq = next.squad; if (sq && sq.tpl === 'pack' && next.slot) { let last = true; for (const m of sq.members) if (m !== next && m.alive && m.def.ai === 'charger' && m.slot && m.slot.lat > next.slot.lat + 0.1) last = false; sq.chLat = last ? -99 : next.slot.lat; } }
    if (next && next.mcd > 0.02) next.mcd = 0.02;
    this._cand = null;
  }

  // ---------------------------------------------------------------- a dash meets a plate-bearer
  _dash(pl, now) {
    const dash = pl.stats && pl.stats.dash; if (!dash || pl.y > 1 || dash.type === 'jump' || dash.type === 'glide' || dash.type === 'burrow') return;
    const WL = FORM.wall, g = this.g;
    for (const sq of this.T.all) {
      const row = sq.wallRow; if (!sq.tpl || sq.broken || !row || !row.length) continue;
      for (const m of row) {
        if (!m.alive || m.state !== 'fight') continue;
        const dx = m.x - pl.x, dz = m.z - pl.z, d = hyp(dx, dz), rr = m.radius + pl.radius + 0.55; if (d > rr || dx * pl.dashX + dz * pl.dashZ <= 0) continue;
        if (m.braced) { // planted: the dash stops here
          const k = d > 0.01 ? (rr - 0.3) / d : 1; pl.x = m.x - dx * k; pl.z = m.z - dz * k; pl.vx = -pl.dashX * 5; pl.vz = -pl.dashZ * 5; pl.dashT = Math.min(pl.dashT, 0.01); m.kx = 0; m.kz = 0;
          if (this.post(m, _p) && hyp(_p.x - m.x, _p.z - m.z) < 2) { m.x += (_p.x - m.x) * 0.6; m.z += (_p.z - m.z) * 0.6; } // (and it is not shouldered off its place by the contact)
          if (!(m._dashAt > now - 0.8)) { m._dashAt = now; this.stats.braceStop++; g.fx.ring(m.x, m.z, m.radius + 0.4, m.radius + 2, 0.25, 0xffffff, 2); g.fx.shake && g.fx.shake(0.2); g.audio.play('land', { vol: 0.5 }); this._say(sq, m.x, m.z, ['Feet planted!', 'BRACED'], 'brace', 1.5); }
        } else if (!(m._dashAt > now - 1.2)) { // on the move, turning or open: it goes flying out of the line
          m._dashAt = now; this.breach(m, WL.outT); if (m.knock) m.knock(pl.dashX * WL.dashKnock, pl.dashZ * WL.dashKnock); m._mvBreak = true; control(m, 'open', WL.dashStun); this.stats.dashOut++;
          g.fx.sparks && g.fx.sparks(m.x, 1.6, m.z, 6, 0xffffff, 8); this._say(sq, m.x, m.z, ['Bumped out of line!', 'OUT OF LINE'], 'out', 1.5);
        }
      }
    }
  }

  _syncLeaders(dt) {
    const g = this.g, es = g.enemies, FL = FORM.leader, now = g.time;
    for (let i = 0; i < es.length; i++) {
      const e = es[i]; if (!e || !e.alive || e.isBoss || (e.def && (e.def.mini || e.def.swarm || e.def.holo))) continue;
      const sq = e.squad, active = !!(sq && sq.tpl && !sq.broken && sq.leader === e);
      if (active) {
        if (e._baseScale === undefined) { e._baseScale = e.mech ? e.mech.scale : e.def.scale || 1; e._baseRadius = e.radius; }
        const want = (e.def.elite ? FL.eliteScale || 1.12 : sq.reformed ? FL.reformScale || 1.2 : FL.scale || 1.28) * (e._enraged ? 1.06 : 1);
        if (e._leadK === undefined) {
          const snap = now - (sq.born || 0) < 1.8 || !!(e.post && e.post.asleep);
          e._leadK = snap ? want : 1;
          if (snap && e.mech) { e.mech.scale = e._baseScale * want; e.mech.root.scale.setScalar(e.mech.scale); if (e.mech.walker) e.mech.walker.reset(e.mech.root); }
        } else e._leadK = damp(e._leadK, want, 7, dt);
        if (e.mech) e.mech.scale = e._baseScale * e._leadK;
        else if (e.root) e.root.scale.setScalar(e._baseScale * e._leadK);
        e.radius = e._baseRadius * (1 + (e._leadK - 1) * (FL.radK ?? 0.5));
        e._leadRate = e._enraged ? 1.42 : FL.rate || 1.18;
        if (!e._enraged && g.state === 'play' && !(e.post && e.post.asleep) && e.hp > 0 && e.hp <= e.maxHp * 0.42) {
          e._enraged = true;
          e.spdK = Math.max(e.spdK || 1, 1.25);
          if (e.gd) { e.gd.v = Math.min(e.gd.max, e.gd.v + e.gd.max * 0.45); e.guardDownT = 0; }
          if (e.mech) { e.mech.flash = 1; e.mech.sq = -0.18; }
          const pl = g.player;
          if (pl && pl.alive && hyp(pl.x - e.x, pl.z - e.z) < 4.5) {
            const dx = pl.x - e.x, dz = pl.z - e.z, d = hyp(dx, dz) || 1;
            pl.vx += (dx / d) * 14; pl.vz += (dz / d) * 14;
          }
          g.fx.shake && g.fx.shake(0.24);
          this._startBannerCast(sq, this._variantOf(sq), true);
        }
      } else if (e._leadK !== undefined && e._leadK > 1.001) {
        e._leadK = damp(e._leadK, 1, 8, dt); if (e._leadK < 1.005) e._leadK = 1;
        if (e.mech) e.mech.scale = e._baseScale * e._leadK;
        else if (e.root) e.root.scale.setScalar(e._baseScale * e._leadK);
        e.radius = e._baseRadius * (1 + (e._leadK - 1) * (FL.radK ?? 0.5));
        e._leadRate = 1;
      }
    }
  }
  _tickBanners(dt) {
    const g = this.g, now = g.time;
    for (const sq of this.T.all) {
      if (!sq.tpl || sq.broken) { if (sq.cast || sq.prism || sq.bLaser) this._endBannerFx(sq); continue; }
      const L = sq.leader;
      if (!L || !L.alive) { if (sq.cast || sq.prism || sq.bLaser) this._endBannerFx(sq); continue; }
      const tg = sq.target && sq.target.alive !== false ? sq.target : g.player;
      if (sq.cast) {
        if (L.stunT > 0 || L.guardDownT > now) {
          if (sq.cast.h) sq.cast.h.cancel();
          sq.cast = null;
          this._say(sq, L.x, L.z, ['Bell dropped!', 'BANNER INTERRUPTED'], 'int', 2, this.war ? 'grim' : 'cozy');
        } else {
          sq.cast.t += dt;
          if (sq.cast.h) { sq.cast.h.x = L.x; sq.cast.h.z = L.z; }
          if (sq.cast.t >= sq.cast.T) {
            const C = sq.cast; sq.cast = null;
            if (tg) this._fireBanner(sq, L, C.vIdx, C.enrage, tg);
          }
        }
      }
      if (sq.bLaser) {
        const B = sq.bLaser;
        if (L.stunT > 0) { if (B.h) B.h.cancel(); sq.bLaser = null; }
        else {
          B.t += dt;
          const u = Math.min(1, B.t / B.T), a = B.c + B.dir * (-0.52 + 1.04 * u), sx = Math.sin(a), sz = Math.cos(a);
          const len = this.wallLen(L.x, L.z, sx, sz, Math.min(24, g.world.rayHit(L.x, L.z, sx, sz, 24)));
          if (B.h) { B.h.x = L.x; B.h.z = L.z; B.h.a = a; B.h.len = len; }
          const bc = this._stdCol(4), ly = (L.gy || 0) + 2.8;
          g.fx.beam(L.x, ly, L.z, L.x + sx * len, 1.1, L.z + sz * len, 0xffffff, 0.14, 0.06, 3);
          g.fx.beam(L.x, ly, L.z, L.x + sx * len, 1.1, L.z + sz * len, bc, 0.3, 0.07, 2.4);
          if ((B.tk -= dt) <= 0) { B.tk = 0.11; mvKit.strike(g, L, 10, mvKit.inLane(L.x, L.z, a, len, 1.4), 0, sx, sz); g.fx.sparks(L.x + sx * len, 1.0, L.z + sz * len, 2, bc, 4); }
          if (B.t >= B.T) { if (B.h) B.h.cancel(); sq.bLaser = null; }
        }
      }
      if (sq.prism) {
        const PR = sq.prism;
        if (L.stunT > 0) { for (const h of PR.hs) if (h) h.cancel(); sq.prism = null; }
        else {
          PR.t += dt; PR.a += 0.78 * dt;
          const bc = this._stdCol(4), ly = (L.gy || 0) + 2.9, fire = (PR.tk -= dt) <= 0;
          if (fire) PR.tk = 0.11;
          for (let i = 0; i < 4; i++) {
            const a = PR.a + i * 1.5708, sx = Math.sin(a), sz = Math.cos(a);
            const len = this.wallLen(L.x, L.z, sx, sz, Math.min(19, g.world.rayHit(L.x, L.z, sx, sz, 19)));
            const h = PR.hs[i]; if (h) { h.x = L.x; h.z = L.z; h.a = a; h.len = len; }
            g.fx.beam(L.x, ly, L.z, L.x + sx * len, 1.1, L.z + sz * len, 0xffffff, 0.13, 0.06, 3);
            g.fx.beam(L.x, ly, L.z, L.x + sx * len, 1.1, L.z + sz * len, bc, 0.28, 0.07, 2.4);
            if (fire) { mvKit.strike(g, L, 9.5, mvKit.inLane(L.x, L.z, a, len, 1.35), 0, sx, sz); g.fx.sparks(L.x + sx * len, 1.0, L.z + sz * len, 2, bc, 4); }
          }
          if (PR.t >= PR.T) { for (const h of PR.hs) if (h) h.cancel(); sq.prism = null; }
        }
      }
    }
  }

  // ---------------------------------------------------------------- frame
  update(dt) {
    const g = this.g, pl = g.player, now = g.time;
    this._syncLeaders(dt);
    this._tickBanners(dt);
    if ((this.chT -= dt) <= 0) { this.chT = 0.2; this._chargers(); }
    if (pl && pl.alive) {
      const dashing = pl.dashT > 0;
      if (dashing) this._dash(pl, now);
      if (dashing && !this.dashWas) this._punish('dash');
      if (pl.specCd > this.specWas + 0.5) this._punish('special');
      this.dashWas = dashing; this.specWas = pl.specCd || 0;
    }
    // a braced bearer does not give to a shove
    for (const sq of this.T.all) if (sq.fstate === 'locked' && sq.wallRow) for (const m of sq.wallRow) if (m.braced) { m.kx *= 0.2; m.kz *= 0.2; }
    // a holding formation's members turn together to face where it faces (a hostile only turns while it walks: standing in a
    // slot it kept whatever way its last step took it, so a held line looked like a crowd)
    { const r = FORM.face * dt;
      for (const sq of this.T.all) { const st = sq.fstate; if (!sq.tpl || sq.broken || sq.ax === undefined || (st !== 'hold' && st !== 'locked' && st !== 'tell')) continue;
        for (const m of sq.members) { if (!m.alive || !m.slot || m.slot.sq !== sq || m.slot.role === 'flank' || m.mv || m.stunT > 0 || hyp(m.vx || 0, m.vz || 0) > 1.5) continue; m.heading += clamp(angDiff(m.heading, sq.fa), -r, r); } } }
    this._draw();
    if (this.dbg && (this.dbgT = (this.dbgT || 0) - dt) <= 0) { this.dbgT = 0.4; this.dbg.textContent = this.readout(); }
  }

  // ---------------------------------------------------------------- readout (stable: the squad marker and the debug list read this)
  squads() {
    const out = this.rows; let n = 0;
    for (const sq of this.T.all) {
      let alive = 0; for (const m of sq.members) if (m.alive) alive++; if (!alive) continue;
      const r = out[n] || (out[n] = {}), D = sq.def; n++;
      r.id = sq.id; r.tpl = sq.tpl || null; r.name = D ? D.name : null; r.job = D ? D.job : null; r.counter = D ? D.counter : null;
      r.state = sq.state === 'retreat' ? 'retreat' : sq.tpl ? sq.fstate : 'loose'; r.alive = alive; r.n0 = sq.n0; r.leader = sq.leader && sq.leader.alive ? sq.leader : null; r.members = sq.members; r.x = sq.cx; r.z = sq.cz; r.asleep = !!(sq.members[0].post && sq.members[0].post.asleep);
    }
    out.length = n; return out;
  }
  readout() {
    const L = [];
    for (const r of this.squads()) L.push(`#${r.id} ${r.tpl || 'loose'} ${r.state}${r.asleep ? ' (asleep)' : ''} ${r.alive}/${r.n0} lead:${r.leader ? r.leader.type : '-'} [${r.members.map((m) => m.type + (m.slot ? ':' + m.slot.role : '') + (m.braced ? '*' : '') + (m.linkN ? '+' + m.linkN : '')).join(' ')}] @${r.x.toFixed(0)},${r.z.toFixed(0)}`);
    return L.join('\n') || '(no squads)';
  }
  // on-screen list, debug builds only (__hp.squads(true))
  show(on) {
    if (!DEBUG || typeof document === 'undefined') return;
    if (on && !this.dbg) { const el = (this.dbg = document.createElement('pre')); el.style.cssText = 'position:fixed;left:8px;top:120px;z-index:99;margin:0;padding:6px 8px;font:11px/1.35 monospace;color:#cfe;background:rgba(0,0,0,.55);pointer-events:none;white-space:pre'; document.body.appendChild(el); }
    else if (!on && this.dbg) { this.dbg.remove(); this.dbg = null; }
  }

  dispose() {
    for (const sq of this.T.all) this._endBannerFx(sq);
    this.show(false); const sc = this.g.scene;
    for (const k in this.bars) for (const m of this.bars[k]) sc.remove(m);
    for (const f of this.flags) sc.remove(f);
    for (const k in this.geo) this.geo[k].dispose(); for (const k in this.mats) this.mats[k].dispose();
    if (this.stdGeos) for (const g of this.stdGeos) g.dispose();
    if (this.stdMat) this.stdMat.dispose();
  }
}
