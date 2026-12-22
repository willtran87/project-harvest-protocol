// @ts-check
// Hangar turntable, Title plaza diorama framing, equip-hold inspection zoom, and Photo Mode controls.
import { report } from '../core/report.js';
import { Theme, tx } from '../core/theme.js';
import { damp, angDiff, rand } from '../core/util.js';
import { MISSIONS } from '../data/missions.js';
import { slices } from '../core/slices.js';

/** @param {any} app @param {boolean} on */
export function photoMode(app, on) {
  if (app.state !== 'hub') return;
  if (on && !app.photo) {
    app._photoReturn = null;
    app.photo = { vh: 8.5, y: 2.2, elev: app.px.elev, elev0: app.px.elev, yaw0: app.px.yaw, pose: 0 };
    app.previewPart(null);
    app.ui.showPhoto();
  } else if (!on && app.photo) {
    if (app.hold) app.px.setAngles(app.photo.yaw0, app.photo.elev0);
    else app._photoReturn = { yaw: app.photo.yaw0, elev: app.photo.elev0 };
    app.photo = null;
    app.ui._lastHubTab = '';
    app.ui.showHub();
  }
}

/** @param {any} app */
export function snapPhoto(app) {
  app.px.fx.flash = 0;
  app.px.render(app.hangar.scene, 0);
  try {
    app.canvas.toBlob((bl) => {
      if (!bl) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(bl);
      a.download = 'harvest-protocol-frame.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    }, 'image/png');
  } catch (e) {
    report('photo:save', e);
  }
  app.audio.play('equip');
  if (!(app.px.reduce && app.px.reduce.flash)) app.px.fx.flash = 0.4;
  app.ui.toast(tx(['Say cheese! Saved to your downloads.', 'FRAME CAPTURED // SAVED']));
}

/** @param {any} app */
export function cyclePhotoPose(app) {
  const m = app.showMech;
  const n = (app.photo.pose = (app.photo.pose + 1) % 5);
  if (n === 0) {
    m.kick(1, 1.1);
    m.kick(-1, 1.1);
  } else if (n === 1) {
    if (m.victory) m.victory();
    else m.emote('roar', 1.4);
  } else if (n === 2) {
    m.flP = 0.34;
  } else if (n === 3) {
    m.sq = 0.16;
    if (m.idleFlourish) m.idleFlourish();
  } else {
    m.kick(1, 0.6);
    m.spin(1, 40);
    m.spin(-1, 40);
  }
  app.hangar.flourish(0.6);
}

/** @param {any} app @param {number} dt */
export function stepHubAndTitleView(app, dt) {
  const px = app.px;
  const title = app.state === 'title';
  const dio = title && app.diorama && app.showMech.root.parent === app.diorama.anchor ? app.diorama : null;
  slices.run();
  if (dio) {
    dio.update(dt, { dragging: app.dragging, turn: app.turn, audio: app.audio });
  } else if (app.hangar) {
    app.hangar.update(dt);
    if (Theme.idx && (app.save.recovered || 0) > 0 && (app._vitalsT -= dt) <= 0) {
      app._vitalsT = 4.6;
      if (app.audio.ctx && app.audio.vol > 0 && app.audio.fxVol > 0) {
        app.audio.tone('sine', 1046, 1040, 0.14, 0.022, { dest: app.audio.amb, attack: 0.015 });
      }
    }
  }
  if (!dio && app.hangarFx) app.hangarFx.update(dt);
  const m = app.showMech;
  if (app.launchFold) app.launchFold.update(dt);
  {
    const wantOff = !title && !app.photo && !app.launchFold && app.state === 'hub' && app.ui.hubState.tab === 'missions';
    if (wantOff && !app._wasMechOff && !app.hold) app._mechHideT = 0.15;
    else if (!wantOff) app._mechHideT = 0;
    app._wasMechOff = wantOff;
    if (app._mechHideT > 0) app._mechHideT = Math.max(0, app._mechHideT - dt);
    const off = wantOff && !(app._mechHideT > 0);
    if (m.root.visible === off) {
      m.root.visible = !off;
      if (m.blob) m.blob.visible = !off;
      if (m.footBlobs) for (const f of m.footBlobs) f.visible = !off;
    }
    if (app.hangar && app.hangar.scene) {
      if (!dio && off) {
        if (app._mechShadowClean) app.hangar.scene.userData.shadowStatic = true;
        else { app.px.renderer.shadowMap.needsUpdate = true; app._mechShadowClean = true; }
      } else {
        app._mechShadowClean = false;
        app.hangar.scene.userData.shadowStatic = false;
      }
    }
  }
  const slot = !title && !app.photo && app.ui.hubState.tab === 'hangar' ? app.ui.hubState.slot : null;
  const Q = Math.PI / 4;
  const hy = m.legs.hipY;
  const VT = {
    head: [hy + m.core.head[1] + 0.5, 7.2, Q + 0.3],
    core: [hy + 1.0, 8.4, Q + 0.4],
    arms: [hy + 0.9, 8.8, Q],
    legs: [hy * 0.5 + 0.6, 8.4, Q + 0.5],
    wl: [hy + 0.8, 8.6, -Q + 0.5],
    wr: [hy + 0.8, 8.6, 3 * Q - 0.5],
    bl: [hy + 1.1, 8.8, Q + Math.PI - 0.7],
    br: [hy + 1.1, 8.8, Q + Math.PI - 0.1],
    pilot: [hy + m.core.head[1] + 0.3, 7.6, Q + 0.2],
    tail: [hy + 0.6, 8.8, Q + Math.PI - 0.4],
    mantle: [hy + 1.4, 8.8, Q + Math.PI - 0.4],
    hat: [hy + m.core.head[1] + 0.65, 6.8, Q + 0.25],
    flair: [hy + 1.45, 8.6, Q + Math.PI - 0.55],
    sl: [hy + 1.2, 8.6, -Q + 0.5],
    sr: [hy + 1.2, 8.6, 3 * Q - 0.5],
    ml: [hy + 0.8, 8.6, -Q + 0.5],
    mr: [hy + 0.8, 8.6, 3 * Q - 0.5],
    dash: [hy * 0.5 + 0.6, 8.4, Q + 0.5],
  };
  // On the mission list the frame stands smaller and lower, under the level preview.
  const V = VT[slot] || (app.photo ? [app.photo.y, app.photo.vh, null] : !title && app.ui.hubState.tab === 'missions' ? [5.6, 15.5, null] : [2.6, 11.5, null]);
  if (app.photo) {
    const ks = app.input.keys;
    if (ks.has('KeyW')) app.photo.y = Math.min(7, app.photo.y + dt * 2.4);
    if (ks.has('KeyS')) app.photo.y = Math.max(0.4, app.photo.y - dt * 2.4);
  }
  if (slot !== app.lastSlot) {
    app.lastSlot = slot;
    if (V[2] !== null && Math.abs(angDiff(app.turn, V[2])) > 1.35) app.userSpin = false;
    app.spinIdle = 9;
  }
  // Equip moment (set in pickPart): turn the new part to the camera, close the view on it, let it slide home, then hold briefly.
  if (app.equipHold && (title || app.photo)) {
    if (app.equipHold.at < 0) m.stwRelax = 1;
    app.equipHold = null;
  }
  const EQ = app.equipHold;
  const eqV = EQ ? VT[EQ.slot] || null : null;
  if (EQ) {
    EQ.t += dt;
    if (EQ.at < 0 && EQ.t > 0.12 && (!eqV || !slot || app.userSpin || Math.abs(angDiff(app.turn, eqV[2])) < 0.3 || EQ.t > 0.45)) {
      EQ.at = EQ.t;
      m.stwRelax = 1;
      app.boltT = 0.3;
    }
    if (EQ.at >= 0 && EQ.t - EQ.at > 0.6) app.equipHold = null;
  }
  app.spinIdle += dt;
  if (!app.dragging) {
    if (eqV && !app.userSpin) app.turn += angDiff(app.turn, eqV[2]) * (1 - Math.exp(-14 * dt));
    else if (V[2] !== null && !app.userSpin) app.turn += angDiff(app.turn, V[2]) * (1 - Math.exp(-4.5 * dt));
    else if (app.spinIdle > 3 && !app.photo) app.turn += dt * 0.3;
  }
  let ox = 0, vv = 0;
  if (app.boltT > 0 && (app.boltT -= dt) <= 0) {
    app.audio.play('click', { vol: 0.8, pitch: 0.8 });
    app.audio.play('lock', { vol: 0.35, pitch: 1.35 });
    m.sq = Math.max(m.sq || 0, 0.08);
    m.flash = Math.max(m.flash || 0, 0.25);
  }
  let dashShow = false;
  if (app.fitT > 0) {
    app.fitT -= dt;
    if (app.fitSlot === 'legs') {
      ox = Math.sin(app.fitT * 9) * 0.45;
      vv = Math.cos(app.fitT * 9) * 0.45 * 9;
      dashShow = app.fitT > 0.26 && app.fitT < 0.62;
      if (dashShow) vv = 7;
    }
  }
  app.idleT -= dt;
  if (app.idleT <= 0) {
    app.idleT = rand(3.5, 7);
    const r = Math.random();
    if (title && m.idleFlourish && r > 0.5) m.idleFlourish();
    if (r < 0.35) {
      const sd = Math.random() < 0.5 ? 1 : -1;
      m.kick(sd, 0.5);
      m.spin(sd, 24);
    } else if (r < 0.65) {
      m.flP = 0.16;
    } else {
      m.sq = 0.07;
    }
  }
  const h = app.turn, fx_ = Math.sin(h), fz_ = Math.cos(h);
  const pose = { x: fx_ * ox, z: fz_ * ox, y: 0, heading: h, aim: h + Math.sin(app.t * 0.8) * (slot ? 0.16 : 0.42), vx: fx_ * vv, vz: fz_ * vv, skate: dashShow };
  m.update(dt, pose);
  app.viewTarget = V;
  const hf = !title && !app.photo ? app.hFit : null;
  const whole = hf && hf.vh > app.viewTarget[1];
  if (app._photoReturn && !app.photo) {
    const pr = app._photoReturn, dy = angDiff(px.yaw, pr.yaw), de = pr.elev - px.elev;
    if (Math.abs(dy) < 0.0015 && Math.abs(de) < 0.0015) {
      px.setAngles(pr.yaw, pr.elev);
      app._photoReturn = null;
    } else {
      px.setAngles(px.yaw + dy * (1 - Math.exp(-6.5 * dt)), damp(px.elev, pr.elev, 6.5, dt));
    }
  }
  const noMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const eqA = EQ && hf && app.ui.build && !noMotion ? app.ui.build.anchor(EQ.slot, app._eqA || (app._eqA = px.target.clone())) : null;
  const camK = eqA ? 9 : 5;
  const gShift = title ? (app.ui.settingsOpen ? 3.8 : 2.65) : hf ? hf.shift - (eqA ? eqA.dot(px.right) : 0) : 0;
  const titleVh = (dio ? 11.45 : 8.4) * (app._doorPush && !noMotion ? 0.915 : 1);
  const gVh = title ? titleVh : eqA ? Math.max(6.2, hf.vh * 0.64) : whole ? hf.vh : app.viewTarget[1];
  const gY = title ? 2.1 : (eqA ? eqA.y : whole ? hf.cy : app.viewTarget[0]) + (hf ? hf.lift : 0);
  if (app._snapHubCam) {
    app._snapHubCam = false;
    app.camShift = gShift;
    px.viewHeight = !app.hold && !noMotion ? gVh * 1.065 : gVh;
    app.camY = gY;
  } else {
    app.camShift = Math.abs(app.camShift - gShift) < 0.002 ? gShift : damp(app.camShift, gShift, camK, dt);
    px.viewHeight = Math.abs(px.viewHeight - gVh) < 0.002 ? gVh : damp(px.viewHeight, gVh, camK, dt);
    app.camY = Math.abs(app.camY - gY) < 0.002 ? gY : damp(app.camY, gY, camK, dt);
  }
  px.target.set(0, app.camY, 0).addScaledVector(px.right, -app.camShift);
  app.canvas.style.cursor = app.dragging ? 'grabbing' : 'grab';
  px.fx.glitch = Math.max(0, px.fx.glitch - dt * 0.35);
  px.fx.flash = Math.max(0, px.fx.flash - dt * 1.5);
  if (title && app.titleFade !== undefined && app.titleFade < 1) {
    app.titleFade = Math.min(1, app.titleFade + dt / 1.75);
    px.fx.fade = app.titleFade * app.titleFade * (3 - 2 * app.titleFade);
  }
  if (app._titleCalm > 0) app._titleCalm = Math.max(0, app._titleCalm - dt);
  if (Theme.idx && !(title && app._titleCalm > 0) && Math.random() < dt * 0.25) px.fx.glitch = Math.max(px.fx.glitch, 0.25);
  if (!Theme.idx && !title && !app.save.broke) {
    const prog = MISSIONS.slice(0, 5).filter((q) => app.save.missions[q.id]?.cleared).length;
    if (prog >= 1 && Math.random() < dt * (0.012 + prog * 0.014)) {
      px.fx.glitch = Math.max(px.fx.glitch, 0.12 + prog * 0.05);
      app.ui.leak(prog);
      if (prog >= 3) app.audio.play('glitch', { vol: 0.08 + prog * 0.03 });
    }
  }
  if (dio) {
    let alt = null;
    if (app.dioAlt && app.altMech && app._dioAltReady && !(px.reduce && px.reduce.flash)) {
      app.slipT -= dt;
      if (app.slipT <= 0 && app.slip <= 0) {
        app.slip = app.slipLen = rand(0.6, 1.3);
        app.slipT = rand(4.5, 9);
        px.fx.glitch = Math.max(px.fx.glitch, 0.3);
        app.audio.play('glitch', { vol: 0.12 });
      }
      if (app.slip > 0) {
        app.slip -= dt;
        app.dioAlt.update(dt);
        app.altMech.update(dt, pose);
        const k = 1 - Math.max(0, app.slip) / app.slipLen;
        const s = (app._ts = app._ts || { x: 0, y: 0 });
        px.worldToScreen((app._tv = app._tv || px.target.clone()).set(0, 2, 0), s);
        alt = { scene: app.dioAlt.scene, look: app.dioAltLook, cx: s.x / window.innerWidth, cy: 1 - s.y / window.innerHeight, r: 0.0001 + Math.sin(k * Math.PI) * 0.3, aspect: window.innerWidth / window.innerHeight, tiles: 13, stray: 1.4, drain: 0.2, calm: 0 };
      }
    }
    px.render(dio.scene, dt, alt);
  } else {
    px.render(app.hangar.scene, dt);
  }
}
