// @ts-check
// Things in a level you can use, and things in it that are on nobody's side.
// Machines: walk up, press the interact key (G). Neutrals: a rival frame that fights everyone, and animals that stampede.
import * as THREE from 'three';
import { Builder } from '../gfx/build.js';
import { rand, clamp } from '../core/util.js';
import { Enemy } from './enemies.js';
import { control } from './control.js';
import { NEUTRAL_INK } from './marks.js';
import { BUILDERS } from '../mech/builders.js';
import { PARTS } from '../mech/parts.js';
import { buildHatGroup } from '../mech/wear.js';

const RIVAL_OUTFITS = [
  ['f_viking_croissant', 'f_signboard'],
  ['h_colander', 'f_sashimono'],
  ['h_dimmadome', 'f_tube_man'],
  ['h_lion_mane', 'f_torii_gong'],
];

const H = Math.PI / 2, TAU = Math.PI * 2;
const shadow = (m) => { m.traverse((o) => { if (o.isMesh) o.castShadow = true; }); return m; };

export const MACHINES = {
  // Climb on: for six seconds you are a gun emplacement. Press again to get off.
  turret(C, p) {
    const g = C.g, b = new Builder(C.P), top = new Builder(C.P);
    b.cyl(C.war ? C.P.metalD : C.P.stoneD, 1.2, 1.4, 0.5, 10, 0, 0.25, 0); b.cyl(C.war ? C.P.metal : C.P.woodD, 0.4, 0.5, 1.0, 8, 0, 1.0, 0);
    if (C.war) { top.cbox(C.P.metalD, 1.2, 0.7, 1.4, 0, 0, 0, 0.08); for (const x of [-0.3, 0.3]) top.cyl(C.P.metal, 0.12, 0.14, 2.2, 6, x, 0.05, 1.4, H); top.gbox(C.P.glow, 2.2, 0.5, 0.2, 0.06, 0, 0.3, -0.5); }
    else { top.cbox(C.P.cloth1, 1.2, 0.7, 1.4, 0, 0, 0, 0.14); top.cyl(0xfff2c8, 0.3, 0.36, 2.0, 10, 0, 0.05, 1.3, H); top.torus(0xffd84a, 0.36, 0.08, 0, 0.05, 2.3, 0, 0, 0, 10); top.ball(C.P.food1, 0.3, 0, 0, 0.6, -0.3); }
    const m = shadow(b.build()), tm = shadow(top.build()); tm.position.y = 1.7; m.add(tm); m.position.set(p.x, 0, p.z); g.scene.add(m);
    let on = 0, cd = 0, shot = 0;
    const ob = C.W.addObstacle({
      x: p.x, z: p.z, hx: 0.72, hz: 0.72, h: 2.3, alive: true, hp: 320, sturdy: true, _adopted: true, kind: 'turret', mesh: m,
      colors: C.war ? [C.P.metalD, C.P.metal] : [C.P.cloth1, 0xfff2c8, 0xffd84a], scrap: 14,
      onHit: () => on > 0,
      onBreak: () => {
        if (on > 0) { on = 0; g.player.x = p.x; g.player.z = p.z + 2.2; }
        if (!C.war && g.fx.splat) g.fx.splat(p.x, p.z, 1.8, 0xff8ab0);
        g.explode(p.x, p.z, 3.0, 110, 0, { color: C.war ? 0xffb040 : 0xffd84a });
      },
    });
    return { x: p.x, z: p.z, mesh: m, r: 3.4, label: ['Mount the Pie Cannon', 'MAN THE EMPLACEMENT'],
      ready: () => ob.alive && (cd <= 0 || on > 0),
      gone: () => !ob.alive,
      use() { if (!ob.alive) return; if (on > 0) { on = 0.001; return; } on = 6; g.audio.play('buy'); C.say(['All aboard!', 'EMPLACEMENT MANNED']); },
      update(dt) {
        if (!ob.alive) return;
        cd -= dt; const pl = g.player;
        if (on > 0) {
          on -= dt; pl.x = p.x; pl.z = p.z - 0.01; pl.vx = pl.vz = 0; pl.invulnT = Math.max(pl.invulnT || 0, 0.1);
          const a = Math.atan2(pl.aimPoint.x - p.x, pl.aimPoint.z - p.z); tm.rotation.y = a;
          shot -= dt;
          if (shot <= 0) { shot = 0.13; const s = Math.sin(a), c = Math.cos(a); g.proj.spawn({ team: 0, kind: 'bullet', x: p.x + s * 2.4, y: 1.9, z: p.z + c * 2.4, ang: a + rand(-0.03, 0.03), speed: 46, life: 1.1, dmg: 24 * pl.dmgMul(), color: C.war ? 0xffb040 : 0xffe08a, wid: 0.2, len: 1.1, r: 0.3 }); g.fx.muzzle(p.x + s * 2.4, 1.9, p.z + c * 2.4, a, C.war ? 0xffb040 : 0xffe08a, 1.2); g.audio.play('auto', { vol: 0.3 }); }
          if (on <= 0) { cd = 16; pl.x = p.x; pl.z = p.z + 2.2; C.say(['Out of pie!', 'BARRELS COOLING']); }
        }
      },
      state: () => (on > 0 ? Math.ceil(on) + 's' : cd > 0 ? Math.ceil(cd) + 's' : '') };
  },
  // Lobs one very large thing at wherever you are aiming.
  catapult(C, p) {
    const g = C.g, b = new Builder(C.P), arm = new Builder(C.P);
    b.cbox(C.war ? C.P.metalD : C.P.wood, 2.2, 0.5, 3.0, 0, 0.4, 0, 0.06); for (const x of [-0.9, 0.9]) b.box(C.war ? C.P.metal : C.P.woodD, 0.24, 1.6, 0.24, x, 1.2, 0.4);
    b.box(C.war ? C.P.metalD : C.P.woodD, 2.04, 0.14, 0.14, 0, 1.9, 0.4); // the axle the arm turns on, post to post
    for (const x of [-1.2, 1.2]) for (const z of [-1.0, 1.0]) b.axle(0x1a1a1e, 0.4, 0.16, 10, x, 0.4, z);
    arm.box(C.war ? C.P.metal : C.P.woodD, 0.2, 0.2, 3.2, 0, 0, -1.2); arm.lathe(C.war ? C.P.metalD : 0xb8b8c0, [[0.1, 0], [0.5, 0.1], [0.6, 0.34], [0.5, 0.3], [0, 0.12]], 10, 0, 0.05, -2.9);
    if (C.war) arm.gball(C.P.glow, 2.4, 0.36, 0, 0, 0.5, -2.9); else arm.ball(C.P.food2, 0.4, 1, 0, 0.5, -2.9);
    const m = shadow(b.build()), am = shadow(arm.build()); am.position.set(0, 1.9, 0.4); m.add(am); m.position.set(p.x, 0, p.z); g.scene.add(m);
    let cd = 0, swing = 0;
    const ob = C.W.addObstacle({
      x: p.x, z: p.z, hx: 1.05, hz: 1.15, h: 2.2, alive: true, hp: 300, sturdy: true, _adopted: true, kind: 'catapult', mesh: m,
      colors: C.war ? [C.P.metalD, C.P.metal] : [C.P.wood, C.P.woodD, C.P.food2], scrap: 14,
      onBreak: () => {
        if (cd <= 0) {
          const aa = m.rotation.y || rand(TAU), tx2 = p.x + Math.sin(aa) * 14, tz2 = p.z + Math.cos(aa) * 14;
          g.proj.lob({ team: 0, x0: p.x, y0: 2.6, z0: p.z, x1: tx2, z1: tz2, T: 0.95, dmg: 200 * g.player.dmgMul(), aoe: 5.0, height: 8.5 });
          g.fx.telegraph(tx2, tz2, 5.0, 0.95, C.war ? 0xffb040 : 0xffd84a);
          g.floatText(p.x, 2.8, p.z, C.war ? 'MORTAR COOK-OFF' : 'Wild pudding!', C.war ? 'grim' : 'cozy');
        }
      },
    });
    return { x: p.x, z: p.z, mesh: m, r: 3.6, label: ['Fling the Pudding Catapult', 'FIRE SIEGE MORTAR'],
      ready: () => ob.alive && cd <= 0,
      gone: () => !ob.alive,
      use() { if (!ob.alive) return; const pl = g.player; cd = 11; swing = 1; let dx = pl.aimPoint.x - p.x, dz = pl.aimPoint.z - p.z; const d = Math.hypot(dx, dz) || 1, k = Math.min(1, 34 / d); m.rotation.y = Math.atan2(dx, dz);
        g.proj.lob({ team: 0, x0: p.x, y0: 3, z0: p.z, x1: p.x + dx * k, z1: p.z + dz * k, T: 1.1, dmg: 260 * pl.dmgMul(), aoe: 5.5, height: 10 }); g.fx.telegraph(p.x + dx * k, p.z + dz * k, 5.5, 1.1, C.war ? 0xffb040 : 0xffd84a); g.audio.play('explode', { size: 0.8, vol: 0.5 }); g.fx.shake(0.2); },
      update(dt) { if (!ob.alive) return; cd -= dt; swing = Math.max(0, swing - dt * 1.2); am.rotation.x = swing * 1.3; },
      state: () => (cd > 0 ? Math.ceil(cd) + 's' : '') };
  },
  // A crane with a load hanging over a marked spot. Lure something under it, then let go (or shoot the crane to snap the line).
  crane(C, p) {
    const g = C.g, b = new Builder(C.P), a = C.rng() * TAU, tx = p.x + Math.sin(a) * 9, tz = p.z + Math.cos(a) * 9;
    b.cbox(C.war ? C.P.metalD : C.P.woodD, 1.6, 0.6, 1.6, 0, 0.3, 0, 0.06); b.box(C.war ? C.P.metal : C.P.wood, 0.4, 8, 0.4, 0, 4.3, 0); b.box(C.war ? C.P.metal : C.P.wood, 0.3, 0.3, 10, 0, 8.2, 4.4); b.box(C.war ? C.P.metalD : C.P.woodD, 0.2, 0.2, 3, 0, 7.6, -1.2, -0.5);
    const m = shadow(b.build()); m.position.set(p.x, 0, p.z); m.rotation.y = a; g.scene.add(m);
    const lb = new Builder(C.P); if (C.war) { lb.cbox(C.P.metalD, 2.6, 1.6, 2.6, 0, 0, 0, 0.1); lb.gbox(C.P.glow2, 2, 2.0, 0.2, 0.06, 0, 0, 1.32); } else { lb.cbox(C.P.wood, 2.6, 1.6, 2.6, 0, 0, 0, 0.1); for (let i = 0; i < 6; i++) lb.ball([C.P.food1, C.P.food2, C.P.food3][i % 3], 0.5, 0, -0.8 + (i % 3) * 0.8, 1.0, -0.4 + ((i / 3) | 0) * 0.8); }
    lb.cyl(0x2a2a2e, 0.04, 0.04, 2, 4, 0, 1.8, 0);
    const load = shadow(lb.build()); load.position.set(tx, 6.4, tz); g.scene.add(load);
    const col = C.war ? 0xff7a2a : 0xff9a4a;
    const mark = C.marker(tx, tz, 4.2, col, 0.5);
    const pb = new Builder(C.P);
    pb.cyl(C.war ? 0x262a32 : C.P.woodD, 1.45, 1.55, 0.08, 10, 0, 0.04, 0);
    for (const s of [-1, 1]) pb.box(C.war ? 0xffd020 : 0xe85a4a, 2.1, 0.05, 0.28, 0, 0.08, 0, 0, s * 0.785, 0);
    for (let k = 0; k < 4; k++) { const aa = k * H + 0.785; pb.cyl(col, 0.1, 0.12, 0.28, 6, Math.cos(aa) * 1.55, 0.14, Math.sin(aa) * 1.55); }
    const pad = pb.build(undefined, { shadow: false }); pad.position.set(tx, g.levelAt ? g.levelAt(tx, tz) : 0, tz); g.scene.add(pad);
    const lbl = C.addLabel ? C.addLabel(tx, tz, 4.2, 1.8, ['Crane drop spot · lure them under', 'CRANE DROP ZONE · LURE UNDER'], col) : null;
    let cd = 0, fall = -1;
    const dropNow = () => { if (fall < 0 && cd <= 0 && load.visible) { fall = 0; g.fx.telegraph(tx, tz, 4.2, 0.55, 0xff4030); g.audio.play('warn1', { vol: 0.6 }); } };
    const clearExtra = () => { load.visible = false; mark.visible = false; pad.visible = false; if (lbl) lbl.live = false; if (load.parent) g.scene.remove(load); if (pad.parent) g.scene.remove(pad); };
    const ob = C.W.addObstacle({
      x: p.x, z: p.z, hx: 0.85, hz: 0.85, h: 8.2, alive: true, hp: 520, sturdy: true, _adopted: true, kind: 'crane', mesh: m,
      colors: C.war ? [C.P.metal, C.P.metalD] : [C.P.wood, C.P.woodD], scrap: 18,
      onHit: (d, o2) => {
        if (cd <= 0 && fall < 0 && o2.hp - d < 360) {
          dropNow();
          g.floatText(p.x, 4.2, p.z, C.war ? 'WINCH LINE SNAPPED' : 'Rope snapped!', C.war ? 'grim' : 'cozy');
        }
        return false;
      },
      onBreak: () => { if (cd <= 0 && fall < 0) dropNow(); else if (fall < 0) clearExtra(); },
    });
    return { x: p.x, z: p.z, mesh: m, r: 3.4, label: ['Drop the crane load', 'RELEASE CRANE LOAD'],
      ready: () => ob.alive && cd <= 0 && fall < 0,
      gone: () => !ob.alive && fall < 0,
      use() { if (ob.alive) dropNow(); },
      update(dt) {
        cd -= dt;
        if (fall >= 0) { fall += dt; load.position.y = Math.max(0.8, 6.4 - fall * fall * 22);
          if (load.position.y <= 0.8) { fall = -1; cd = 18; g.explode(tx, tz, 4.6, 340 * g.player.dmgMul(), 0, { color: C.war ? 0xffb040 : 0xffd84a }); C.wreck(tx, tz, 4.6, 400); if (Math.hypot(g.player.x - tx, g.player.z - tz) < 4) C.hurt(g.player, 40, tx, tz); g.fx.shake(0.6); g.hitstop(0.05); g.dropScrap(tx, tz, 12); if (!ob.alive) clearExtra(); }
        } else if (!ob.alive) { if (load.visible) clearExtra(); return; }
        else if (cd > 0) load.position.y = clamp(0.8 + (1 - cd / 18) * 5.6 * 1.2, 0.8, 6.4); // winching back up
        else load.position.y = 6.4 + Math.sin(g.time * 1.3) * 0.12;
        if (ob.alive) mark.material.opacity = cd <= 0 ? 0.5 : 0.15;
      },
      extra: [load, mark, pad], state: () => (cd > 0 ? Math.ceil(cd) + 's' : '') };
  },
  // A drink for the road: costs a few coins, mends a little and speeds your fire.
  vending(C, p) {
    const g = C.g, b = new Builder(C.P);
    if (C.war) { b.cbox(C.P.metalD, 1.4, 2.6, 1.1, 0, 1.3, 0, 0.08); b.gbox(C.P.glow2, 2.2, 1.0, 1.2, 0.06, 0, 1.6, 0.56); b.box(C.P.accent, 1.42, 0.2, 1.12, 0, 0.5, 0); }
    else { b.cbox(C.P.cloth1, 1.4, 2.6, 1.1, 0, 1.3, 0, 0.14); b.box(0x9ad8ff, 1.0, 1.3, 0.06, 0, 1.6, 0.56); for (let i = 0; i < 6; i++) b.cyl([0xff8ab0, 0xffd84a, 0x8dc24a][i % 3], 0.12, 0.12, 0.3, 8, -0.3 + (i % 3) * 0.3, 1.35 + ((i / 3) | 0) * 0.5, 0.5); b.box(0x2a2224, 0.8, 0.3, 0.08, 0, 0.5, 0.56); b.cbox(0xfff2c8, 1.5, 0.3, 1.2, 0, 2.7, 0, 0.1); }
    const m = shadow(b.build()); m.position.set(p.x, 0, p.z); g.scene.add(m);
    const o = C.W.addObstacle({ x: p.x, z: p.z, hx: 0.7, hz: 0.55, h: 2.6, alive: true, hp: 260, kind: 'vending', mesh: m, colors: [0xd8442f, 0xfff2c8] });
    let cd = 0, uses = 3, spilt = false; const cost = 12;
    return { x: p.x, z: p.z, mesh: m, r: 3.4, label: [`Buy a fizzy drink (${cost})`, `DISPENSE STIM (${cost})`], ready: () => cd <= 0 && uses > 0 && o.alive && g.stats.scrap >= cost,
      use() { const pl = g.player; g.stats.scrap -= cost; uses--; cd = 8; pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * 0.16); pl.overT = Math.max(pl.overT || 0, 6); pl.heat = Math.max(0, pl.heat - pl.heatCap * 0.4); g.audio.play('buy'); g.fx.ring(pl.x, pl.z, 0.4, 3, 0.4, C.war ? 0x49ff8a : 0xff8ab0, 2); C.say(['Fizzy!', 'STIM ADMINISTERED']); if (!C.war && g.fx._hearts) g.fx._hearts(pl.x, 3, pl.z, 4); },
      update(dt) { cd -= dt; if (!o.alive && !spilt) { spilt = true; g.dropScrap(p.x, p.z, 20); } },
      gone: () => !o.alive || uses <= 0, state: () => (uses > 0 ? '×' + uses : '') };
  },
  // Park here for three quiet seconds and it puts a third of your hull back. Twice.
  repair(C, p) {
    const g = C.g, b = new Builder(C.P), posts = [];
    b.cyl(C.war ? C.P.metalD : C.P.stoneD, 3.0, 3.1, 0.14, 16, 0, 0.07, 0);
    const m = shadow(b.build()); m.position.set(p.x, 0, p.z); g.scene.add(m);
    for (let i = 0; i < 4; i++) {
      const a = i * H + 0.78, px = p.x + Math.cos(a) * 2.8, pz = p.z + Math.sin(a) * 2.8;
      if (!C.inside(px, pz)) continue;
      const pb = new Builder(C.P);
      if (C.war) { pb.box(C.P.metal, 0.3, 2.4, 0.3, 0, 1.2, 0); pb.gball(C.P.glow2, 2.4, 0.2, 0, 0, 2.6, 0); }
      else { pb.cyl(C.P.woodD, 0.12, 0.14, 2.4, 6, 0, 1.2, 0); pb.ball(0xffd84a, 0.24, 0, 0, 2.6, 0); }
      const pm = shadow(pb.build()); pm.position.set(px, 0, pz); g.scene.add(pm);
      posts.push(pm);
      C.W.addObstacle({ x: px, z: pz, hx: 0.26, hz: 0.26, h: 2.6, alive: true, hp: 110, _adopted: true, kind: 'dpost', mesh: pm, sparks: C.war, colors: C.war ? [C.P.metal, C.P.glow2] : [C.P.woodD, 0xffd84a], scrap: 2 });
    }
    const mark = C.marker(p.x, p.z, 3, C.war ? 0x49ff8a : 0x8dff6a, 0.4);
    let uses = 2, hold = 0;
    return { x: p.x, z: p.z, mesh: m, auto: true, label: ['Tea break: stand still to mend', 'REPAIR BAY: HOLD POSITION'], ready: () => uses > 0,
      use() {},
      update(dt) {
        const pl = g.player; mark.material.opacity = uses > 0 ? 0.4 : 0.08;
        const inK = uses > 0 && pl.alive && pl.hp < pl.maxHp * 0.98 && Math.hypot(pl.x - p.x, pl.z - p.z) < 3 && !C.foes(p.x, p.z, 9);
        hold = inK ? hold + dt : 0;
        if (inK && Math.random() < dt * 10) g.fx.sparks(pl.x + rand(-1, 1), 0.4, pl.z + rand(-1, 1), 1, C.war ? 0x49ff8a : 0x8dff6a, 3);
        if (hold >= 3) { hold = 0; uses--; pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * 0.34); g.fx.ring(p.x, p.z, 0.5, 4, 0.5, 0x8dff6a, 2.2); g.audio.play('buy'); C.say(['Good as new!', 'HULL RESTORED']); }
      },
      extra: [mark, ...posts], gone: () => uses <= 0, state: () => (hold > 0 ? Math.round((hold / 3) * 100) + '%' : uses > 0 ? '×' + uses : '') };
  },
};

// ---------------------------------------------------------------------
// Neutral actors
// ---------------------------------------------------------------------
// What marks a neutral out from a hostile: a diamond turning overhead, sky blue in the market and pale grey in the war layer
// (marks.js NEUTRAL_INK: not the objective's gold, the side task's lilac or a hostile's red). One small lit mesh per neutral, moved with it.
function neutralMark(C, r, top) {
  // (guide-fix, marks.js: no ground ring any more, rings on the ground are for objectives and threats; the diamond in its own colour)
  const b = new Builder(C.P), col = NEUTRAL_INK[C.war ? 1 : 0], k = C.war ? 2.2 : 1.5; void r;
  b.gbox(col, k, 0.5, 0.5, 0.5, 0, top, 0, 0.62, 0.79, 0); b.gbox(col, k, 0.07, 0.5, 0.07, 0, top - 0.7, 0);
  const m = b.build(undefined, { shadow: false }); m.userData.dyn = true; m.name = 'neutralmark'; C.g.scene.add(m); return m;
}
export const NEUTRALS = {
  // Pigeons (or scrap rats) loaf about until something goes bang near them; then they run through anything in the way.
  flock(C) {
    const g = C.g, herds = [];
    for (let h = 0; h < 2; h++) {
      const p = C.spot(12, 30, g.player), list = [];
      for (let i = 0; i < 7; i++) {
        const b = new Builder(C.P);
        if (C.war) { b.cbox(C.P.metalD, 0.5, 0.36, 0.8, 0, 0.3, 0, 0.06); b.gbox(C.P.glow, 2.2, 0.3, 0.08, 0.05, 0, 0.36, 0.42); b.cyl(C.P.metal, 0.03, 0.03, 0.7, 4, 0, 0.3, -0.6, H * 0.8); }
        else { b.ball(i % 3 ? 0xd8d8e0 : 0xfff6dc, 0.34, 1, 0, 0.4, 0, 0.9, 1, 1.2); b.ball(i % 3 ? 0xb8b8c8 : 0xfff6dc, 0.2, 0, 0, 0.74, 0.3); b.cone(0xf2a02a, 0.07, 0.2, 4, 0, 0.72, 0.52, H); b.cone(i % 3 ? 0xa8a8b8 : 0xf2e2b8, 0.2, 0.4, 4, 0, 0.44, -0.46, -H * 0.8); }
        const m = b.build(); const x = p.x + rand(-2.4, 2.4), z = p.z + rand(-2.4, 2.4); m.position.set(x, 0, z); m.rotation.y = rand(TAU); g.scene.add(m);
        list.push({ m, x, z, ph: rand(TAU) });
      }
      herds.push({ list, x: p.x, z: p.z, run: 0, dx: 0, dz: 0, cool: 0, hit: new Map(), mark: neutralMark(C, 3.1, 2.4), told: false });
    }
    return {
      startle(x, z) { for (const h of herds) if (h.run <= 0 && h.cool <= 0 && Math.hypot(h.x - x, h.z - z) < 11) { const a = Math.atan2(h.x - x, h.z - z) + rand(-0.4, 0.4); h.dx = Math.sin(a); h.dz = Math.cos(a); h.run = 3.6; g.banner(['Stampede!', 'VERMIN SWARM // SCATTER'], 'warn', 1.2); g.audio.play('warn2', { vol: 0.5 }); } },
      update(dt) {
        const pl = g.player;
        for (const h of herds) {
          h.cool -= dt;
          // anything loud nearby sets them off: a blast, a dash through them, a fight on top of them
          if (h.run <= 0 && h.cool <= 0 && ((g.lightPulse || 0) > 0.35 && Math.hypot(pl.x - h.x, pl.z - h.z) < 22 || (pl.dashT > 0 && Math.hypot(pl.x - h.x, pl.z - h.z) < 4) || C.foes(h.x, h.z, 4))) this.startle(pl.x, pl.z);
          if (h.run > 0) {
            h.run -= dt; const sp = 15 * dt;
            let nx = h.x + h.dx * sp, nz = h.z + h.dz * sp; if (!C.inside(nx, nz)) { h.dx = -h.dx; h.dz = -h.dz; nx = h.x; nz = h.z; }
            h.x = nx; h.z = nz; C.wreck(h.x, h.z, 2.2, 60 * dt * 6);
            for (const t of [...g.enemies, pl]) { if (!t.alive || t.isBoss || Math.hypot(t.x - h.x, t.z - h.z) > 3 + (t.radius || 1)) continue; const last = h.hit.get(t) ?? -9; if (g.time - last < 0.7) continue; h.hit.set(t, g.time); C.hurt(t, t === pl ? 12 : 34, h.x, h.z); C.shove(t, h.dx * 5, h.dz * 5); if (t !== pl) control(t, 'slow', 1.2); }
            if (Math.random() < dt * 24) g.fx.dust(h.x + rand(-2, 2), h.z + rand(-2, 2), 1, 0.4, 1.5);
            if (h.run <= 0) h.cool = 8;
          }
          // the ring and diamond go with the herd (and say what it is the first time you come close)
          { const y = g.world.heightAt ? g.world.heightAt(h.x, h.z) : 0; h.mark.position.set(h.x, y, h.z); h.mark.rotation.y = g.time * (h.run > 0 ? 5 : 0.8);
            if (!h.told && Math.hypot(pl.x - h.x, pl.z - h.z) < 15) { h.told = true; g.floatText(h.x, y + 3.6, h.z, C.tx(['Pigeons: nobody\'s side. A bang sets them running.', 'VERMIN // NO SIDE // LOUD NOISE STARTS A RUN']), C.war ? 'grim' : 'cozy'); } }
          let i = 0;
          for (const q of h.list) {
            const a = (i++ / h.list.length) * TAU + q.ph * 0.2, R = h.run > 0 ? 1.6 : 2.2, tx = h.x + Math.cos(a) * R, tz = h.z + Math.sin(a) * R, k = Math.min(1, dt * (h.run > 0 ? 9 : 2));
            const ox = q.x, oz = q.z; q.x += (tx - q.x) * k; q.z += (tz - q.z) * k;
            q.m.position.set(q.x, (g.world.heightAt ? g.world.heightAt(q.x, q.z) : 0) + (h.run > 0 ? Math.abs(Math.sin(g.time * 16 + q.ph)) * 0.4 : Math.max(0, Math.sin(g.time * 2 + q.ph)) * 0.08), q.z);
            if (h.run > 0) q.m.rotation.y = Math.atan2(h.dx, h.dz); else if (Math.hypot(q.x - ox, q.z - oz) < 0.002 && Math.random() < dt * 0.6) q.m.rotation.y += rand(-1, 1);
          }
        }
        return true;
      },
      dispose() { for (const h of herds) { for (const q of h.list) { g.scene.remove(q.m); C.drop(q.m); } g.scene.remove(h.mark); C.drop(h.mark); } },
    };
  },
  // A rival frame turns up part way through and fights everybody. Beat it for a big purse.
  rival(C) {
    const g = C.g; let e = null, state = 0, shotT = 2, sayT = 0, mark = null, expd = null;
    const unmark = () => { if (mark) { g.scene.remove(mark); C.drop(mark); mark = null; } };
    return {
      list: () => (e && e.alive ? [e] : []),
      update(dt) {
        if (state === 0) {
          if (!expd && g.state === 'play' && g.frames && g.frames.expect) { expd = g.tier >= 6 ? 'x_heavy' : 'x_grunt'; g.frames.expect(expd); } // its frame is made ready before it turns up (framepool.js)
          if (g.state !== 'play' || g.time < 26 + C.rng() * 0.01) return true;
          if (expd && g.frames) { g.frames.unexpect(expd); expd = null; }
          state = 1; const p = g.world.spawnPoint(g.player.x, g.player.z, 16, 24);
          g.fx.spawnBeam(p.x, p.z, C.war ? 0xb07aff : 0xffd84a); g.audio.play('warn1', { vol: 0.8 });
          g.banner(['A sleepwalker wanders in, half awake!', 'ROGUE FRAME // HALF WOKEN // HOSTILE TO ALL'], 'warn', 2.6);
          const type = g.tier >= 6 ? 'x_heavy' : 'x_grunt';
          try { e = new Enemy(g, type, p.x, p.z, { rival: true, plain: true }); } catch (err) { e = null; state = 3; return true; }
          e.rival = true; e.maxHp = e.hp = (e.hp || 300) * 1.9; e.hp0 = e.hp; e.name = ['Sleepwalker', 'Rogue Frame'];
          if (e.mech && e.mech.torso && e.mech.head) {
            try {
              const pair = RIVAL_OUTFITS[(g.tier || 0) % RIVAL_OUTFITS.length], m = e.mech, hp = PARTS[pair[0]], hw = hp && hp.kind === 'hat' ? hp.wear : null;
              if (hw && m._hatSeat) { const hwm = buildHatGroup(hw, { ...m._hatSeat, col: 'B', war: !!C.war }, m.headPal || m.pal, m.mat); m.head.group.add(hwm); m.hatG = hwm; }
              if (pair[1] && BUILDERS[pair[1]] && m._flairSeat) { const F = BUILDERS[pair[1]](m.pal, m.mat).group; F.position.set(m._flairSeat[0], m._flairSeat[1], m._flairSeat[2]); F.rotation.z = 0.08; m.torso.add(F); m.flairG = F; }
            } catch { /* rival style only */ }
          }
          mark = neutralMark(C, (e.radius || 1.2) + 1.3, 5.2);
          return true;
        }
        if (state === 1 && e) {
          if (mark) { mark.position.set(e.x, e.gy || 0, e.z); mark.rotation.y = g.time * 1.4; }
          if (!e.alive) {
            unmark(); state = 2; g.dropScrap(e.x, e.z, 90); g.zones.orb(e.x, e.z); g.stats.scrap += 60;
            const sv = g.app && g.app.save;
            if (sv && Array.isArray(sv.owned) && !sv.owned.includes('f_viking_croissant')) {
              sv.owned.push('f_viking_croissant');
              g.banner(['Picked up the Sleepwalker’s Pastry Horns!', 'SALVAGED: RAIDER CREST'], 'info', 2.8);
            }
            g.floatText(e.x, 4.4, e.z, C.tx(['Sleepwalker woken! +60', 'ROGUE WOKEN +60']), C.war ? 'grim' : 'cozy');
            C.note('rival');
            return true;
          }
          e.update(dt);
          // it has no friends: it shoots at whatever hostile is nearest as well
          shotT -= dt;
          if (shotT <= 0) {
            shotT = 1.5; let best = null, bd = 22;
            for (const t of g.enemies) { if (!t.alive || t === e) continue; const d = Math.hypot(t.x - e.x, t.z - e.z); if (d < bd) { bd = d; best = t; } }
            if (best) { const a = Math.atan2(best.x - e.x, best.z - e.z); for (let i = 0; i < 3; i++) g.proj.spawn({ team: 0, kind: 'bullet', x: e.x + Math.sin(a) * 1.6, y: 1.7, z: e.z + Math.cos(a) * 1.6, ang: a + (i - 1) * 0.07, speed: 30, life: 1, dmg: 20, color: C.war ? 0xb07aff : 0xffd84a, wid: 0.2, len: 0.8, r: 0.26 }); }
          }
          sayT -= dt; if (sayT <= 0) { sayT = rand(9, 14); g.floatText(e.x, 4.2, e.z, C.tx([['My pitch!', 'Out of my kitchen!', 'Amateurs!'][(Math.random() * 3) | 0], ['NO ALLEGIANCE', 'ALL TARGETS VALID', 'SIGNAL REJECTED'][(Math.random() * 3) | 0]]), 'warn'); }
        }
        return true;
      },
      dispose() { unmark(); if (e && e.dispose) e.dispose(); },
    };
  },
};
