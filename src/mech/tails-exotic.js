// @ts-check
// Expansion tail 3D builders (20 distinct Market & War silhouettes across 8 non-spine kinematic rig archetypes).
// Imported by mech/tails.js and driven zero-allocation by tmTick in mech/tailmantle.js.
import * as THREE from 'three';

const H = Math.PI / 2;

/**
 * Build one of the 20 expansion tail rigs. Returns `{ C, gait, actKind, noKink }` or `null` if unknown.
 * @param {string} id
 * @param {any} pal
 * @param {any} mat
 * @param {boolean} war
 * @param {boolean} lite
 * @param {Function} ch
 * @param {(par: THREE.Object3D, x: number, y: number, z: number) => THREE.Group} subNode
 * @param {(p: any) => any} mkB
 * @param {Array<Record<string, any>>} movers
 */
export function buildExoticTail(id, pal, mat, war, lite, ch, subNode, mkB, movers) {
  const K = 'K', L = war ? 'SL' : 'L', G = 'G', W = 'W', R = 'R';
  let C, gait = 'feline', actKind = 'sweep', noKink = true;
  const tipB = mkB(pal);
  const addTip = (zOff = 0) => {
    const m = tipB.build(mat);
    m.position.z = -C.len + zOff;
    C.tip.add(m);
    return m;
  };

  switch (id) {
    case 'tl_salamander': {
      gait = 'aquatic'; actKind = 'emberwake';
      C = ch(4, 0.18, 0.092, 0.055, war ? 'PD' : 'toast', war ? K : 'lettuce', [0.01, 0.05, 0.11, 0.17], 0.88,
        !war ? (b, i, zMid, _bl, rMid) => { if (i % 2 === 0) b.torus('cheese', rMid * 1.1, 0.016, 0, 0, zMid, 0, 0, 0, 12); } : null, true);
      if (war) {
        tipB.cyl(K, 0.095, 0.062, 0.13, 8, 0, 0.04, -0.08, 0.35, 0, 0);
        tipB.torus(W, 0.098, 0.016, 0, 0.09, -0.06, H + 0.35, 0, 0, 10);
      } else {
        /* charred garlic-butter crouton brazier basket */
        tipB.rbox('crust', 0.18, 0.13, 0.18, 0, 0.04, -0.09, 0.04);
        tipB.torus('butter', 0.096, 0.018, 0, 0.105, -0.09, H, 0, 0, 10);
      }
      addTip(-0.02);
      const fn = subNode(C.tip, 0, 0.18, -C.len - 0.11);
      const fb = mkB(pal);
      if (war) {
        fb.gball(R, 2.4, 0.065, 1, 0, 0.02, 0, 0.9, 1.35, 0.9);
        fb.gcyl(W, 2.0, 0.018, 0.048, 0.14, 6, 0, 0.09, 0);
      } else {
        fb.gball('tomato', 1.8, 0.068, 1, 0, 0.02, 0, 1, 1.3, 1);
        fb.cone('butter', 0.052, 0.15, 6, 0, 0.1, 0);
      }
      fn.add(fb.build(mat));
      movers.push({ node: fn, kind: 'pulse', phase: 0.4 });
      break;
    }

    case 'tl_boar': {
      gait = 'heavy'; actKind = 'redline';
      C = ch(2, 0.17, 0.11, 0.095, war ? 'PD' : 'pot', war ? K : 'meat', [0.04, 0.06], 0.92, null, true);
      if (war) {
        tipB.cbox(K, 0.28, 0.15, 0.14, 0, 0.02, -0.08, 0.028);
        for (const s of [-1, 1]) {
          tipB.cyl('PD', 0.052, 0.062, 0.28, 8, s * 0.13, 0.06, -0.19, H - 0.22, s * -0.24, 0);
          tipB.torus(W, 0.058, 0.012, s * 0.15, 0.08, -0.25, -0.22, s * -0.24, 0, 10);
        }
      } else {
        /* cast-iron fajita manifold + twin sizzling chili-oil spouts */
        tipB.rbox('pot', 0.28, 0.15, 0.15, 0, 0.02, -0.08, 0.04);
        tipB.torus('taco', 0.068, 0.02, 0, 0.02, -0.17, 0, 0, 0, 10);
        for (const s of [-1, 1]) {
          tipB.cyl('pot', 0.05, 0.06, 0.26, 8, s * 0.13, 0.06, -0.19, H - 0.22, s * -0.24, 0);
          tipB.torus('tomato', 0.056, 0.013, s * 0.15, 0.08, -0.25, -0.22, s * -0.24, 0, 10);
        }
      }
      addTip(-0.01);
      for (const s of [-1, 1]) {
        const cn = subNode(C.tip, s * 0.165, 0.125, -C.len - 0.33);
        const cb = mkB(pal);
        cb.cbox(war ? L : 'butter', 0.095, 0.022, 0.095, 0, 0.01, -0.045, 0.008);
        cb.gball(war ? R : 'tomato', 1.9, 0.024, 0, 0, -0.018, -0.045);
        cn.add(cb.build(mat));
        movers.push({ node: cn, kind: 'exhaustCap', side: s });
      }
      break;
    }

    case 'tl_yeti': {
      gait = 'heavy'; actKind = 'coolpool';
      /* arched davit crane lifting high behind the waist, suspending a 2-axis swinging cryo/froyo censer */
      C = ch(3, 0.2, 0.082, 0.052, war ? K : 'taco', war ? 'PD' : 'cream', [0.22, 0.24, 0.14], 1, null, true);
      tipB.ball(war ? L : 'butter', 0.048, 1, 0, 0, -0.02);
      addTip();
      const dn = subNode(C.tip, 0, -0.06, -C.len - 0.03);
      const db = mkB(pal);
      if (war) {
        db.cyl(L, 0.016, 0.016, 0.09, 6, 0, -0.045, 0);
        db.cyl('PD', 0.105, 0.085, 0.18, 9, 0, -0.17, 0);
        db.gcyl(G, 2.3, 0.088, 0.088, 0.055, 9, 0, -0.17, 0);
        db.torus(W, 0.11, 0.016, 0, -0.09, 0, H, 0, 0, 12);
      } else {
        /* waffle-cone shackle + tall swirled soft-serve froyo lantern with berry drizzle */
        db.cyl('taco', 0.02, 0.02, 0.08, 6, 0, -0.04, 0);
        db.cone('taco', 0.1, 0.12, 8, 0, -0.25, 0, Math.PI, 0, 0);
        db.ball('cream', 0.105, 1, 0, -0.15, 0, 1, 0.95, 1);
        db.cone('icing', 0.082, 0.13, 8, 0, -0.075, 0);
        db.ball('berry', 0.032, 0, 0.055, -0.13, -0.055);
      }
      dn.add(db.build(mat));
      movers.push({ node: dn, kind: 'davitSwing' });
      break;
    }

    case 'tl_cobra': {
      gait = 'coil'; actKind = 'catalyst';
      C = ch(5, 0.175, 0.088, 0.048, war ? 'PD' : 'avoD', war ? K : 'lettuce', [0.16, 0.22, 0.12, -0.1, -0.14], 1, null, true);
      /* lateral flaring hood ribs mounted cleanly outside seg[3] */
      for (const s of [-1, 1]) {
        const hn = subNode(C.segs[3], s * 0.075, 0, -0.088);
        hn.rotation.y = s * 0.18;
        const hb = mkB(pal);
        if (war) {
          hb.cbox('P', 0.15, 0.034, 0.18, s * 0.08, 0, 0, 0.014);
          hb.gball(G, 2.2, 0.026, 0, s * 0.12, 0.022, 0);
        } else {
          hb.rbox('avo', 0.16, 0.034, 0.19, s * 0.082, 0, 0, 0.018);
          hb.torus('cream', 0.052, 0.012, s * 0.085, 0.02, 0, H, 0, 0, 10);
        }
        hn.add(hb.build(mat));
        movers.push({ node: hn, kind: 'hoodRib', side: s });
      }
      const rn = subNode(C.tip, 0, 0, -C.len - 0.03);
      const rb = mkB(pal);
      if (war) {
        rb.cyl(K, 0.05, 0.034, 0.14, 7, 0, 0, -0.08, H, 0, 0);
        rb.gball(G, 2.3, 0.034, 0, 0, 0, -0.17);
      } else {
        rb.ball('avoD', 0.062, 1, 0, 0, -0.08, 0.9, 0.9, 1.35);
        rb.ball('butter', 0.034, 0, 0, 0, -0.175);
      }
      rn.add(rb.build(mat));
      movers.push({ node: rn, kind: 'rattle' });
      break;
    }

    case 'tl_mantis': {
      gait = 'coil'; actKind = 'catapult';
      /* tall overhead scorpion arch rising cleanly up behind the back without crossing z > 0 */
      C = ch(4, [0.21, 0.23, 0.23, 0.2], 0.085, 0.052, war ? 'P' : 'lettuce', war ? K : 'avo', [0.27, 0.31, 0.31, 0.26], 0.9,
        war ? (b, i, zMid, bodyL, rMid) => { if (i % 2 === 1) b.cbox(W, rMid * 2.0, rMid * 1.4, bodyL * 0.36, 0, 0, zMid, 0.01); } : null, true);
      const mn = subNode(C.tip, 0, 0.04, -C.len - 0.04);
      const mb = mkB(pal);
      if (war) {
        mb.cbox('PD', 0.16, 0.12, 0.2, 0, 0.05, -0.06, 0.025);
        mb.cyl(K, 0.075, 0.058, 0.14, 8, 0, 0.13, -0.04, 0.55, 0, 0);
        mb.gball(G, 2.4, 0.046, 1, 0, 0.18, 0.01);
      } else {
        /* long mint melon-baller scoop cradling a glossy cantaloupe sphere */
        mb.cyl('L', 0.024, 0.028, 0.12, 7, 0, 0.04, -0.03, 0.4, 0, 0);
        mb.lathe('L', [[0.01, 0], [0.095, 0.03], [0.115, 0.085], [0.095, 0.09]], 10, 0, 0.09, 0.01, 0.35, 0, 0);
        mb.ball('salmon', 0.088, 1, 0, 0.165, 0.025);
      }
      mn.add(mb.build(mat));
      movers.push({ node: mn, kind: 'catapult' });
      break;
    }

    case 'tl_walrus': {
      gait = 'heavy'; actKind = 'bunker';
      /* heavy 1-link pneumatic sleeve + axially translating Z-piston pile-bunker / waffle stamper */
      C = ch(1, 0.22, 0.125, 0.115, war ? 'PD' : 'taco', null, [0.0], 1, null, true);
      if (war) {
        tipB.cbox('P', 0.28, 0.24, 0.2, 0, 0, 0.05, 0.035);
        tipB.box(W, 0.29, 0.048, 0.07, 0, 0.095, 0.03);
        for (const s of [-1, 1]) tipB.cyl(L, 0.028, 0.028, 0.18, 6, s * 0.135, 0, 0.05, H, 0, 0);
      } else {
        tipB.rbox('pot', 0.27, 0.23, 0.19, 0, 0, 0.05, 0.045);
        tipB.torus('butter', 0.125, 0.022, 0, 0, -0.01, 0, 0, 0, 12);
      }
      addTip();
      const pn = subNode(C.tip, 0, 0, -C.len - 0.065);
      const pb = mkB(pal);
      if (war) {
        pb.cyl(L, 0.058, 0.064, 0.22, 8, 0, 0, -0.11, H, 0, 0);
        pb.cbox(K, 0.24, 0.2, 0.09, 0, 0, -0.24, 0.022);
        pb.cone(W, 0.055, 0.12, 6, 0, 0, -0.34, -H, 0, 0);
      } else {
        /* brass spring plunger + grid-embossed Belgian waffle stamper head */
        pb.cyl('L', 0.052, 0.058, 0.2, 8, 0, 0, -0.1, H, 0, 0);
        pb.rbox('taco', 0.25, 0.22, 0.085, 0, 0, -0.23, 0.03);
        for (const x of [-0.055, 0.055]) for (const y of [-0.05, 0.05]) pb.box('syrup', 0.055, 0.05, 0.024, x, y, -0.278);
      }
      pn.add(pb.build(mat));
      movers.push({ node: pn, kind: 'piston', baseZ: -C.len - 0.065 });
      break;
    }

    case 'tl_kraken': {
      gait = 'aquatic'; actKind = 'vortex';
      /* 3 radially hinged croissant horns / abyssal tendrils arranged at 120 deg */
      C = ch(2, 0.17, 0.105, 0.088, war ? 'PD' : 'crust', war ? K : 'taco', [0.03, 0.02], 1, null, true);
      tipB.cyl(war ? K : 'butter', 0.105, 0.095, 0.07, 9, 0, 0, -0.035, H, 0, 0);
      tipB.gball(G, 2.0, 0.042, 0, 0, 0, -0.075);
      addTip();
      for (let i = 0; i < 3; i++) {
        const ang = (i / 3) * Math.PI * 2;
        const carrier = subNode(C.tip, Math.cos(ang) * 0.085, Math.sin(ang) * 0.085, -C.len - 0.085);
        carrier.rotation.z = ang - H;
        const tn = subNode(carrier, 0, 0, 0);
        const tb = mkB(pal);
        if (war) {
          tb.cbox('P', 0.052, 0.048, 0.22, 0, 0.03, -0.12, 0.016, 0.28, 0, 0);
          tb.cone(L, 0.034, 0.16, 6, 0, 0.065, -0.28, -H + 0.45, 0, 0);
          tb.gball(G, 2.0, 0.022, 0, 0, 0.03, -0.22);
        } else {
          tb.rbox('taco', 0.078, 0.062, 0.18, 0, 0.025, -0.1, 0.028, 0.24, 0, 0);
          tb.cone('crust', 0.052, 0.19, 7, 0, 0.065, -0.25, -H + 0.48, 0, 0);
        }
        tn.add(tb.build(mat));
        movers.push({ node: tn, kind: 'triClaw', phase: i * 2.094 });
      }
      break;
    }

    case 'tl_lynx': {
      gait = 'feline'; actKind = 'cadence';
      /* lynx bobtail hub trailing twin counter-waving lemon-zest ribbons / monowire whips in distinct Y planes */
      C = ch(2, 0.16, 0.092, 0.078, war ? 'P' : 'butter', war ? K : 'cream', [0.08, 0.1], 1, null, true);
      tipB.ball(war ? 'PD' : 'cream', 0.095, 1, 0, 0.01, -0.05, 1.15, 0.95, 0.9);
      addTip();
      for (const s of [-1, 1]) {
        const wn = subNode(C.tip, s * 0.095, s * 0.038, -C.len - 0.11);
        wn.rotation.y = -s * 0.24;
        const wb = mkB(pal);
        if (war) {
          wb.cbox(K, 0.032, 0.026, 0.44, 0, 0, -0.23, 0.01);
          wb.cbox(L, 0.052, 0.018, 0.14, 0, 0, -0.46, 0.006);
          wb.gball(G, 2.2, 0.024, 0, 0, 0, -0.52);
        } else {
          wb.rbox(s > 0 ? 'butter' : 'cream', 0.068, 0.022, 0.44, 0, 0, -0.23, 0.014, 0, 0, s * 0.22);
          wb.torus('butter', 0.048, 0.015, 0, 0, -0.47, 0, H, 0, 10);
        }
        wn.add(wb.build(mat));
        movers.push({ node: wn, kind: 'twinWhip', side: s });
      }
      break;
    }

    case 'tl_penguin': {
      gait = 'aquatic'; actKind = 'skid';
      /* broad toboggan tail-board + articulated golden butter-pat / carbide skeg */
      C = ch(2, 0.17, 0.105, 0.088, war ? 'PD' : 'taco', war ? K : 'syrup', [-0.08, -0.06], 0.72, null, true);
      const sn = subNode(C.tip, 0, 0, -C.len - 0.03);
      const sb = mkB(pal);
      if (war) {
        sb.cbox('P', 0.34, 0.055, 0.34, 0, 0, -0.18, 0.022);
        sb.cbox(L, 0.26, 0.038, 0.24, 0, -0.042, -0.19, 0.014);
        sb.gbox(G, 1.8, 0.22, 0.02, 0.05, 0, 0.032, -0.31);
      } else {
        sb.rbox('taco', 0.35, 0.062, 0.34, 0, 0.01, -0.18, 0.032);
        sb.rbox('butter', 0.18, 0.058, 0.18, 0, -0.038, -0.19, 0.02);
        sb.rbox('syrup', 0.24, 0.022, 0.16, 0, 0.045, -0.16, 0.01);
      }
      sn.add(sb.build(mat));
      movers.push({ node: sn, kind: 'skeg' });
      break;
    }

    case 'tl_badger': {
      gait = 'heavy'; actKind = 'furrow';
      /* twin-tine wheelie-bar yoke + central spinning pizza-cutter / trench-roller disc with full lateral clearance */
      C = ch(2, 0.175, 0.095, 0.08, war ? K : 'wood', war ? 'PD' : 'woodD', [-0.1, -0.06], 0.9, null, true);
      tipB.cbox(war ? 'PD' : 'woodD', 0.24, 0.075, 0.07, 0, 0, -0.035, 0.018);
      for (const s of [-1, 1]) {
        tipB.cbox(war ? K : 'wood', 0.036, 0.065, 0.24, s * 0.105, 0, -0.16, 0.012);
        tipB.cyl(L, 0.026, 0.026, 0.028, 7, s * 0.125, 0, -0.24, 0, 0, H);
      }
      addTip();
      const wn = subNode(C.tip, 0, 0, -C.len - 0.24);
      const wb = mkB(pal);
      if (war) {
        wb.cyl('PD', 0.155, 0.155, 0.052, 12, 0, 0, 0, 0, 0, H);
        wb.torus(L, 0.155, 0.018, 0, 0, 0, 0, H, 0, 12);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          wb.box(W, 0.048, 0.042, 0.028, 0, Math.cos(a) * 0.155, Math.sin(a) * 0.155, a, 0, 0);
        }
      } else {
        wb.cyl('L', 0.16, 0.16, 0.032, 14, 0, 0, 0, 0, 0, H);
        wb.cyl('tomato', 0.068, 0.068, 0.048, 10, 0, 0, 0, 0, 0, H);
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2;
          wb.box('cream', 0.042, 0.022, 0.09, 0, Math.cos(a) * 0.1, Math.sin(a) * 0.1, a, 0, 0);
        }
      }
      wn.add(wb.build(mat));
      movers.push({ node: wn, kind: 'wheelSpin' });
      break;
    }

    case 'tl_python': {
      gait = 'coil'; actKind = 'tripwire';
      /* side-flanged winch bracket cradling a horizontal rotating pretzel/det-cord spool */
      C = ch(2, 0.17, 0.092, 0.078, war ? K : 'crust', war ? 'PD' : 'woodD', [0.03, 0.02], 1, null, true);
      tipB.cbox(war ? 'PD' : 'woodD', 0.3, 0.07, 0.06, 0, 0, -0.03, 0.018);
      for (const s of [-1, 1]) tipB.cbox(war ? K : 'wood', 0.032, 0.11, 0.24, s * 0.145, 0, -0.15, 0.012);
      addTip();
      const sn = subNode(C.tip, 0, 0, -C.len - 0.2);
      const sb = mkB(pal);
      if (war) {
        sb.cyl('PD', 0.088, 0.088, 0.2, 10, 0, 0, 0, 0, 0, H);
        for (const x of [-0.088, 0.088]) sb.cyl(L, 0.115, 0.115, 0.018, 10, x, 0, 0, 0, 0, H);
        sb.torus(W, 0.092, 0.016, 0, 0, 0, 0, H, 0, 12);
      } else {
        sb.cyl('crust', 0.092, 0.092, 0.2, 10, 0, 0, 0, 0, 0, H);
        for (const x of [-0.055, 0, 0.055]) sb.torus('taco', 0.095, 0.018, x, 0, 0, 0, H, 0, 12);
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2;
          sb.ball('cream', 0.018, 0, (i % 2 ? 1 : -1) * 0.04, Math.cos(a) * 0.105, Math.sin(a) * 0.105);
        }
      }
      sn.add(sb.build(mat));
      movers.push({ node: sn, kind: 'spoolSpin' });
      break;
    }

    case 'tl_hare': {
      gait = 'feline'; actKind = 'doublehop';
      /* compact 1-link spring base + plump powdered-sugar cottontail / pneumatic hop pod */
      C = ch(1, 0.15, 0.09, 0.08, war ? K : 'lettuce', null, [0.1], 1, null, true);
      const pn = subNode(C.tip, 0, 0.02, -C.len - 0.15);
      const pb = mkB(pal);
      if (war) {
        pb.cyl('PD', 0.115, 0.105, 0.18, 9, 0, 0, 0, H, 0, 0);
        for (const z of [-0.05, 0, 0.05]) pb.torus(L, 0.122, 0.016, 0, 0, z, 0, 0, 0, 12);
        pb.gball(G, 2.2, 0.055, 1, 0, 0, -0.1);
      } else {
        pb.ball('cream', 0.155, 2, 0, 0, 0, 1.08, 1.02, 0.96);
        pb.ball('icing', 0.095, 1, 0, 0.09, -0.02, 1.1, 0.65, 1.1);
        for (const s of [-1, 1]) pb.rbox('avo', 0.045, 0.022, 0.11, s * 0.11, -0.08, 0.05, 0.01, 0, s * 0.35, 0);
      }
      pn.add(pb.build(mat));
      movers.push({ node: pn, kind: 'puffPop' });
      break;
    }

    case 'tl_oyster': {
      gait = 'aquatic'; actKind = 'pearlward';
      /* hinged upper & lower scalloped bivalve shells nursing a glowing ward pearl */
      C = ch(2, 0.16, 0.098, 0.082, war ? 'PD' : 'cream', war ? K : 'icing', [0.02, 0.02], 0.9, null, true);
      tipB.gball(G, 2.5, 0.052, 1, 0, 0, -0.15);
      addTip();
      for (const s of [1, -1]) {
        const sn = subNode(C.tip, 0, s * 0.062, -C.len - 0.04);
        sn.rotation.x = s * 0.36;
        const sb = mkB(pal);
        if (war) {
          sb.cbox(s > 0 ? 'P' : 'PD', 0.24, 0.042, 0.24, 0, s * 0.02, -0.13, 0.018);
          sb.box(L, 0.2, 0.024, 0.05, 0, s * 0.042, -0.22);
        } else {
          sb.rbox(s > 0 ? 'cream' : 'icing', 0.25, 0.046, 0.24, 0, s * 0.02, -0.13, 0.026);
          for (let i = -1; i <= 1; i++) sb.rbox('icing', 0.045, 0.024, 0.2, i * 0.068, s * 0.044, -0.13, 0.012);
        }
        sn.add(sb.build(mat));
        movers.push({ node: sn, kind: 'bivalve', side: s });
      }
      break;
    }

    case 'tl_mammoth': {
      gait = 'heavy'; actKind = 'outrigger';
      /* articulated rear artillery spade with left/right planting mochi pads / hydraulic claws */
      C = ch(2, 0.18, 0.11, 0.092, war ? 'PD' : 'icing', war ? K : 'cream', [-0.05, -0.05], 1, null, true);
      tipB.cbox(war ? K : 'woodD', 0.26, 0.1, 0.1, 0, 0, -0.05, 0.024);
      addTip();
      for (const s of [-1, 1]) {
        const on = subNode(C.tip, s * 0.14, -0.02, -C.len - 0.06);
        const ob = mkB(pal);
        if (war) {
          ob.cbox('P', 0.11, 0.055, 0.24, s * 0.04, -0.03, -0.12, 0.016);
          ob.cbox(W, 0.14, 0.075, 0.09, s * 0.05, -0.065, -0.22, 0.016);
        } else {
          ob.cyl('wood', 0.028, 0.032, 0.16, 7, s * 0.03, -0.02, -0.08, H - 0.2, s * -0.18, 0);
          ob.ball(s > 0 ? 'icing' : 'lettuce', 0.095, 1, s * 0.055, -0.05, -0.2, 1.15, 0.68, 1.15);
          ob.ball('cream', 0.045, 0, s * 0.055, 0.01, -0.2);
        }
        on.add(ob.build(mat));
        movers.push({ node: on, kind: 'outrigger', side: s });
      }
      break;
    }

    case 'tl_crab': {
      gait = 'heavy'; actKind = 'backplate';
      /* broad domed copper pot-lid / angled flak clapper tilting behind the waist */
      C = ch(2, 0.16, 0.098, 0.085, war ? K : 'pot', war ? 'PD' : 'taco', [0.04, 0.06], 1, null, true);
      const ln = subNode(C.tip, 0, 0.04, -C.len - 0.06);
      const lb = mkB(pal);
      if (war) {
        lb.cbox('P', 0.42, 0.34, 0.075, 0, 0.02, -0.06, 0.028, -0.24, 0, 0);
        lb.cbox(W, 0.36, 0.06, 0.082, 0, 0.14, -0.09, 0.014, -0.24, 0, 0);
        lb.gball(G, 2.0, 0.036, 0, 0, 0.02, -0.11);
      } else {
        lb.cyl('taco', 0.21, 0.23, 0.055, 14, 0, 0.02, -0.05, H - 0.2, 0, 0);
        lb.torus('pot', 0.22, 0.022, 0, 0.02, -0.045, -0.2, 0, 0, 14);
        lb.torus('L', 0.055, 0.018, 0, 0.03, -0.1, 0, H, 0, 10);
      }
      ln.add(lb.build(mat));
      movers.push({ node: ln, kind: 'clapper' });
      break;
    }

    case 'tl_sheep': {
      gait = 'feline'; actKind = 'fleece';
      /* multi-lobed toasted-coconut wool cloud / chaff pod that swells dynamically with kinetic charge */
      C = ch(2, 0.16, 0.09, 0.078, war ? K : 'crust', war ? 'PD' : 'cream', [0.06, 0.08], 1, null, true);
      const fn = subNode(C.tip, 0, 0.03, -C.len - 0.18);
      const fb = mkB(pal);
      if (war) {
        fb.ball('PD', 0.15, 1, 0, 0, 0);
        fb.torus(L, 0.16, 0.018, 0, 0, 0, H, 0, 0, 12);
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2;
          fb.gball(G, 2.0, 0.032, 0, Math.cos(a) * 0.145, Math.sin(a) * 0.145, 0);
        }
      } else {
        fb.ball('cream', 0.145, 2, 0, 0, 0);
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          fb.ball(i % 2 ? 'bun' : 'cream', 0.082, 1, Math.cos(a) * 0.095, Math.sin(a) * 0.085, -0.02);
        }
        fb.cone('salmon', 0.045, 0.11, 6, 0, 0.04, -0.16, -H + 0.3, 0, 0);
      }
      fn.add(fb.build(mat));
      movers.push({ node: fn, kind: 'fleeceSwell' });
      break;
    }

    case 'tl_seal': {
      gait = 'aquatic'; actKind = 'provision';
      /* clapping twin seal flippers flanking an elevated soy-bottle / supply buoy */
      C = ch(2, 0.17, 0.105, 0.085, war ? 'PD' : 'nori', war ? K : 'cream', [0.02, 0.0], 0.85, null, true);
      const bn = subNode(C.tip, 0, 0.13, -C.len - 0.05);
      const bb = mkB(pal);
      if (war) {
        bb.cyl(L, 0.048, 0.056, 0.14, 8, 0, 0.05, 0);
        bb.gball(G, 2.4, 0.044, 1, 0, 0.14, 0);
      } else {
        bb.ball('cream', 0.068, 1, 0, 0.05, 0, 0.85, 1.25, 0.85);
        bb.cyl('tomato', 0.028, 0.032, 0.045, 7, 0, 0.14, 0);
      }
      bn.add(bb.build(mat));
      movers.push({ node: bn, kind: 'pulse', phase: 0 });
      for (const s of [-1, 1]) {
        const fn = subNode(C.tip, s * 0.105, -0.025, -C.len - 0.05);
        fn.rotation.y = -s * 0.32;
        const fb = mkB(pal);
        if (war) {
          fb.cbox('P', 0.13, 0.034, 0.26, s * 0.03, 0, -0.14, 0.016);
          fb.box(W, 0.1, 0.038, 0.045, s * 0.03, 0, -0.24);
        } else {
          fb.rbox('nori', 0.135, 0.036, 0.26, s * 0.03, 0, -0.14, 0.022);
          fb.ball('salmon', 0.036, 0, s * 0.03, 0.022, -0.16);
        }
        fn.add(fb.build(mat));
        movers.push({ node: fn, kind: 'clapFlipper', side: s });
      }
      break;
    }

    case 'tl_caterpillar': {
      gait = 'aquatic'; actKind = 'symbiont';
      /* plump segmented bulb + elevated ally-tracking V-feeler / umbilical transceiver */
      C = ch(3, 0.165, 0.105, 0.082, war ? 'P' : 'crust', war ? 'PD' : 'butter', [0.03, 0.05, 0.04], 0.95, null, true);
      tipB.ball(war ? 'PD' : 'cream', 0.115, 1, 0, 0.01, -0.09, 1.05, 0.95, 1.15);
      tipB.cyl(war ? K : 'woodD', 0.026, 0.034, 0.09, 7, 0, 0.11, -0.07);
      addTip();
      const an = subNode(C.tip, 0, 0.18, -C.len - 0.07);
      const ab = mkB(pal);
      if (war) {
        ab.cbox(K, 0.16, 0.055, 0.09, 0, 0.02, 0, 0.016);
        for (const s of [-1, 1]) {
          ab.cyl(L, 0.014, 0.02, 0.18, 6, s * 0.08, 0.09, -0.02, -0.2, 0, s * -0.35);
          ab.gball(G, 2.4, 0.028, 0, s * 0.115, 0.175, -0.04);
        }
      } else {
        ab.rbox('taco', 0.14, 0.05, 0.085, 0, 0.02, 0, 0.018);
        for (const s of [-1, 1]) {
          ab.cyl('butter', 0.016, 0.024, 0.18, 6, s * 0.075, 0.09, -0.02, -0.2, 0, s * -0.38);
          ab.gball('avo', 1.8, 0.032, 0, s * 0.115, 0.175, -0.04);
        }
      }
      an.add(ab.build(mat));
      movers.push({ node: an, kind: 'allyTrack' });
      break;
    }

    case 'tl_goat': {
      gait = 'feline'; actKind = 'forager';
      /* sturdy base + upward-curling honey-oat ram's horn / sprung kinetic tuning fork */
      C = ch(2, 0.16, 0.092, 0.075, war ? K : 'crust', war ? 'PD' : 'wood', [0.06, 0.1], 1, null, true);
      const hn = subNode(C.tip, 0, 0.02, -C.len - 0.04);
      const hb = mkB(pal);
      if (war) {
        hb.cbox('PD', 0.18, 0.08, 0.1, 0, 0, -0.05, 0.02);
        for (const s of [-1, 1]) {
          hb.cbox(L, 0.036, 0.24, 0.06, s * 0.068, 0.13, -0.08, 0.012, 0.28, 0, 0);
          hb.gbox(W, 1.9, 0.028, 0.06, 0.045, s * 0.068, 0.24, -0.05);
        }
      } else {
        hb.torus('taco', 0.125, 0.042, 0, 0.12, -0.09, 0, H, 0, 12);
        hb.cone('crust', 0.042, 0.12, 7, 0, 0.22, -0.01, 0.6, 0, 0);
        for (let i = 0; i < 4; i++) {
          const a = i * 1.1;
          hb.ball(i % 2 ? 'berry' : 'seed', 0.024, 0, (i % 2 ? 1 : -1) * 0.038, 0.12 + Math.sin(a) * 0.09, -0.09 + Math.cos(a) * 0.09);
        }
      }
      hn.add(hb.build(mat));
      movers.push({ node: hn, kind: 'rattle' });
      break;
    }

    case 'tl_metronome': {
      gait = 'coil'; actKind = 'tempo';
      /* clockwork egg-timer housing + inverted rhythmic pendulum arm swinging across a clear rear plane */
      C = ch(2, 0.16, 0.09, 0.078, war ? K : 'woodD', war ? 'PD' : 'wood', [0.04, 0.04], 1, null, true);
      if (war) {
        tipB.cbox('PD', 0.22, 0.2, 0.14, 0, 0.06, -0.08, 0.028);
        tipB.torus(L, 0.078, 0.014, 0, 0.07, -0.155, 0, 0, 0, 12);
      } else {
        tipB.cone('cream', 0.135, 0.24, 10, 0, 0.09, -0.085);
        tipB.torus('L', 0.115, 0.016, 0, 0.02, -0.085, H, 0, 0, 12);
      }
      addTip();
      const mn = subNode(C.tip, 0, 0.05, -C.len - 0.19);
      const mb = mkB(pal);
      mb.cyl(L, 0.014, 0.018, 0.3, 6, 0, 0.15, 0);
      mb.cbox(war ? W : 'tomato', 0.068, 0.052, 0.038, 0, 0.21, 0, 0.012);
      mb.gball(G, 2.4, 0.034, 1, 0, 0.31, 0);
      mn.add(mb.build(mat));
      movers.push({ node: mn, kind: 'metronome' });
      break;
    }

    default:
      return null;
  }

  return { C, gait, actKind, noKink };
}
