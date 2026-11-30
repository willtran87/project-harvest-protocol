// @ts-check
// Multi-act 3D chiaroscuro stage for Harvest Protocol's campaign vignettes ('intro', 'break', 'nursery', 'guardian', 'epilogue').
// Drives 3-point studio lighting, zoom-locked 2048x2048 5-tap Bayer-dithered shadows, 8x8 Bayer eclipse reveals
// (including permanent layer shifts), and macro eye zoom bookends (awakening push-in on 'intro', peaceful pull-back on 'epilogue').
import * as THREE from 'three';
import { Builder, SHADE, FX_TIME } from '../gfx/build.js';
import { STILL_LIFE } from '../gfx/still-life.js';
import { smoother } from '../gfx/still-life-sculpt.js';
import { VIGNETTES } from '../data/vignettes.js';
import { VignetteScore } from './vignette-score.js';
import { Theme, tx } from '../core/theme.js';
import { clamp, damp, lerp, smooth } from '../core/util.js';

const LOOK_STILL_MARKET = {
  tint: [1.05, 0.99, 0.94],
  sat: 1.18,
  contrast: 1.14,
  lift: [0, 0, 0],
  outline: 0x150b1c,
  outlineHue: 0x4e2438,
  outlineMix: 0.94,
  crease: 0.33,
  bloom: 1.08,
  vignette: 0.65,
  levels: 48,
  scan: 0,
  grain: 0.015,
  aber: 0,
  sticker: 0,
  atmo: [0, 0, 0],
  bgK: [1, 1],
  grade: 'none',
  rampCool: [0.72, 0.67, 1.00],
  rampWarm: [1.14, 1.03, 0.88],
};

const LOOK_STILL_WAR = {
  tint: [0.95, 0.98, 1.05],
  sat: 1.08,
  contrast: 1.15,
  lift: [0, 0, 0],
  outline: 0x07060c,
  outlineHue: 0x281234,
  outlineMix: 0.96,
  crease: 0.34,
  bloom: 1.16,
  vignette: 0.65,
  levels: 40,
  scan: 0.035,
  grain: 0.022,
  aber: 0.0005,
  sticker: 0.14,
  stickerColor: 0xff78dc,
  atmo: [0, 0, 0],
  bgK: [1, 1],
  grade: 'none',
  rampCool: [0.70, 0.82, 1.12],
  rampWarm: [1.10, 0.94, 1.06],
};

const STILL_GRADE = {
  shadow: [0.82, 0.75, 1.16],
  high: [1.12, 1.02, 0.89],
  amt: 0.82,
  contrast: 1.08,
  paper: 0,
  outline: 0.92,
};

function addStudioLights(scene, war, vigId = 'intro') {
  if (vigId === 'intro') {
    const hemi = new THREE.HemisphereLight(war ? 0x5c728c : 0xffebd0, war ? 0x1a1024 : 0x382038, war ? 0.54 : 0.55);
    hemi.userData.base = hemi.intensity;
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(war ? 0xd8e8ff : 0xfff1d6, war ? 1.58 : 1.86);
    const dir = new THREE.Vector3(-0.62, 0.86, 0.52).normalize();
    sun.userData.dir = dir;
    sun.position.copy(dir).multiplyScalar(28);
    sun.userData.base = sun.intensity;
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.radius = 18;
    const c = sun.shadow.camera;
    c.left = -3.8; c.right = 3.8; c.top = 3.8; c.bottom = -3.8; c.near = 1; c.far = 70;
    sun.shadow.bias = -0.00035;
    sun.shadow.normalBias = 0.014;
    scene.add(sun);
    scene.add(sun.target);
    const rim = new THREE.DirectionalLight(war ? 0xff78dc : 0xffd074, 0.84);
    rim.position.set(-16, 11, -16);
    scene.add(rim);
    const moonRim = new THREE.DirectionalLight(war ? 0x6ac8ff : 0x6e92ec, war ? 0.30 : 0.25);
    moonRim.position.set(14, -4, -14);
    scene.add(moonRim);
    const under = new THREE.PointLight(war ? 0xff78dc : 0xffa834, war ? 0.85 : 0.95, 4.4, 1.8);
    under.position.set(0, 0.25, 0);
    scene.add(under);
    return { hemi, sun, rim, moonRim, under };
  }

  const skyCol = war
    ? 0x728eac
    : vigId === 'break' ? 0xe8f2ff : vigId === 'epilogue' ? 0xfff0d2 : 0xffebd0;
  const gndCol = war
    ? 0x221832
    : vigId === 'guardian' ? 0x3c1c18 : 0x382038;
  const hemi = new THREE.HemisphereLight(skyCol, gndCol, war ? 0.72 : 0.56);
  hemi.userData.base = hemi.intensity;
  scene.add(hemi);

  const sunCol = war
    ? 0xdceaff
    : vigId === 'epilogue' ? 0xfff3d6 : vigId === 'guardian' ? 0xffead0 : 0xfff1d6;
  const sun = new THREE.DirectionalLight(sunCol, war ? 1.66 : 1.68);
  const dir = new THREE.Vector3(-0.62, 0.86, 0.52).normalize();
  sun.userData.dir = dir;
  sun.position.copy(dir).multiplyScalar(28);
  sun.userData.base = sun.intensity;
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 18;
  const c = sun.shadow.camera;
  c.left = -3.8; c.right = 3.8; c.top = 3.8; c.bottom = -3.8; c.near = 1; c.far = 70;
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.014;
  scene.add(sun);
  scene.add(sun.target);

  const rimHex = war
    ? (vigId === 'break' ? 0x72d8ff : 0xff78dc)
    : vigId === 'break' ? 0xbce6ff : vigId === 'guardian' ? 0xff9a48 : 0xffd074;
  const rim = new THREE.DirectionalLight(rimHex, war ? 0.92 : 0.82);
  rim.position.set(-16, 11, -16);
  scene.add(rim);

  const moonRim = new THREE.DirectionalLight(war ? 0x72d4ff : 0x6e92ec, war ? 0.42 : 0.28);
  moonRim.position.set(14, -4, -14);
  scene.add(moonRim);

  const underHex = war
    ? (vigId === 'guardian' ? 0xff7a2a : 0xc874e8)
    : vigId === 'guardian' ? 0xff7828 : vigId === 'nursery' ? 0xffb246 : 0xffa834;
  const under = new THREE.PointLight(underHex, war ? 0.52 : 0.46, 5.2, 1.8);
  under.position.set(-0.4, -0.75, 0.75);
  scene.add(under);

  return { hemi, sun, rim, moonRim, under };
}

function buildAtmosphereField(war) {
  let s = 4211;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

  const bFar = new Builder();
  for (let i = 0; i < 68; i++) {
    const a = rnd() * Math.PI * 2;
    const y = (rnd() - 0.5) * 9.5;
    const r = 7.0 + rnd() * 7.5;
    const sz = 0.015 + rnd() * 0.020;
    const col = war
      ? (i % 5 === 0 ? 0xff78dc : i % 3 === 0 ? 0x7ad8ff : 0x4a5a6e)
      : (i % 6 === 0 ? 0xffb8d8 : i % 2 === 0 ? 0xffe4b8 : 0x6e5a7a);
    bFar.gbox(col, i % 4 === 0 ? 1.35 : 0.75, sz, sz, sz, Math.cos(a) * r, y, Math.sin(a) * r);
  }

  const bNear = new Builder();
  for (let i = 0; i < 24; i++) {
    const a = rnd() * Math.PI * 2;
    const y = (rnd() - 0.5) * 4.6;
    const r = 2.6 + rnd() * 2.2;
    const sz = 0.012 + rnd() * 0.014;
    const col = war ? (i % 2 === 0 ? 0xff78dc : 0x6ac8ff) : (i % 4 === 0 ? 0xffb8dc : 0xffdc96);
    bNear.gball(col, 1.55, sz, 0, Math.cos(a) * r, y, Math.sin(a) * r);
  }

  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const farGrp = bFar.build(undefined, { shadow: false, glowMat });
  const nearGrp = bNear.build(undefined, { shadow: false, glowMat });

  /** @type {Array<{ node: THREE.Group, x0: number, z0: number, ySeed: number, spd: number, phase: number }>} */
  const embers = [];
  const wrap = new THREE.Group();
  wrap.add(farGrp, nearGrp);
  for (let i = 0; i < 18; i++) {
    const be = new Builder();
    const col = war ? (i % 2 ? 0xff78dc : 0x7ad8ff) : (i % 5 === 0 ? 0xffa8d2 : i % 2 ? 0xffe8aa : 0xf4b24e);
    be.gball(col, i % 3 === 0 ? 1.75 : 1.35, 0.013 + (i % 3) * 0.006, 1);
    const eg = be.build(undefined, { shadow: false, glowMat });
    const a = rnd() * Math.PI * 2;
    const r = 1.65 + rnd() * 2.15;
    wrap.add(eg);
    embers.push({
      node: eg,
      x0: Math.cos(a) * r,
      z0: Math.sin(a) * r,
      ySeed: rnd(),
      spd: 0.045 + rnd() * 0.035,
      phase: rnd() * Math.PI * 2,
    });
  }

  return {
    group: wrap,
    far: farGrp,
    near: nearGrp,
    embers,
    dispose() {
      wrap.traverse((/** @type {any} */ o) => { if (o.geometry) o.geometry.dispose(); });
      glowMat.dispose();
    },
  };
}

export class VignetteStage {
  /**
   * @param {any} app
   * @param {string} id
   * @param {() => void} onDone
   * @param {{ layer?: 0 | 1, pure?: boolean }} [opts]
   */
  constructor(app, id, onDone, opts = {}) {
    this.app = app;
    this.px = app.px;
    this.audio = app.audio;
    this.id = VIGNETTES[id] ? id : 'intro';
    this.def = /** @type {any} */ (VIGNETTES[this.id]);
    this.opts = opts || {};
    this.onDone = onDone;
    this.t = 0;
    this.done = false;
    this._mx = 0;
    this._my = 0;
    this._mxT = 0;
    this._myT = 0;
    this.score = new VignetteScore(this.audio, this.id);
    this._rimCol = new THREE.Color();
    this._warmRim = new THREE.Color(0xffe6bd);
    this._chorusRim = new THREE.Color(0xff78dc);
    this._eyeWorld = new THREE.Vector3();
    /** @type {HTMLDivElement | null} */ this.el = null;
    /** @type {HTMLElement | null} */ this.subEl = null;
    /** @type {HTMLElement | null} */ this.txtEl = null;
    this._activeCap = -1;
    this._activeLook = null;

    this._prev = {
      yaw: this.px.yaw,
      elev: this.px.elev,
      vh: this.px.viewHeight,
      target: this.px.target.clone(),
    };

    /** @type {((e: PointerEvent) => void) | null} */
    this._onMove = (/** @type {PointerEvent} */ e) => {
      const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
      this._mxT = clamp((e.clientX / w) * 2 - 1, -1, 1);
      this._myT = clamp((e.clientY / h) * 2 - 1, -1, 1);
    };
    window.addEventListener('pointermove', this._onMove);

    const resolvedLayer = this.opts.layer !== undefined
      ? this.opts.layer
      : (this.def.defaultLayer !== undefined ? this.def.defaultLayer : Theme.idx);
    const startWar = resolvedLayer === 1;
    this.startWar = startWar;
    this.pureLayer = !!this.opts.pure;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050409);
    this.lights = addStudioLights(this.scene, startWar, this.id);
    if (this.px.lights && this.px.lights.twin) this.px.lights.twin(this.scene);
    /** @type {ReturnType<typeof buildAtmosphereField> | null} */
    this.stars = buildAtmosphereField(startWar);
    this.scene.add(this.stars.group);

    this.altScene = new THREE.Scene();
    this.altScene.background = new THREE.Color(0x050409);
    this.altLights = addStudioLights(this.altScene, !startWar, this.id);
    if (this.px.lights && this.px.lights.twin) this.px.lights.twin(this.altScene);
    /** @type {ReturnType<typeof buildAtmosphereField> | null} */
    this.altStars = buildAtmosphereField(!startWar);
    this.altScene.add(this.altStars.group);

    /** @type {Array<{ def: any, pivot: THREE.Group, altPivot: THREE.Group, model: any, altModel: any }>} */
    this.acts = this.def.acts.map((actDef, i) => {
      const fn = STILL_LIFE[actDef.piece] || STILL_LIFE.ramen_bowl;
      const pivot = new THREE.Group();
      const altPivot = new THREE.Group();
      const model = fn(startWar ? 1 : 0);
      const altModel = fn(startWar ? 0 : 1);
      pivot.add(model.root);
      altPivot.add(altModel.root);
      pivot.visible = i === 0;
      altPivot.visible = i === 0;
      this.scene.add(pivot);
      this.altScene.add(altPivot);
      return { def: actDef, pivot, altPivot, model, altModel };
    });

    this.primaryLook = startWar ? LOOK_STILL_WAR : LOOK_STILL_MARKET;
    this.altLook = startWar ? LOOK_STILL_MARKET : LOOK_STILL_WAR;
    this._restoreLook = Theme.idx === 1 ? LOOK_STILL_WAR : LOOK_STILL_MARKET;

    this.px.resetView();
    this.px.setAngles(Math.PI / 4, (this.def.acts[0].elev * Math.PI) / 180);
    this.px.target.set(0, 0.1, 0);
    this.px.viewHeight = this.def.acts[0].vh0;
    this.px.setGrade(STILL_GRADE);
    this.px.applyLook(this.primaryLook);
    this._activeLook = this.primaryLook;
    this.px.fx.fade = 0;
    this.px.fx.glitch = 0;
    this.px.fx.flash = 0;
    this.px.fx.hurt = 0;

    // Pre-warm all acts across both scenes before playback begins so zero WebGL shaders compile mid-reel!
    if (this.px.warmDraw) {
      const initOpts = { assemble: false, spread: 0, emerge: 1, eyeOpen: 0.92, zoom: 0 };
      for (const a of this.acts) {
        a.pivot.visible = true;
        a.altPivot.visible = true;
        a.model.update(0, initOpts);
        a.altModel.update(0, initOpts);
      }
      this.px.warmDraw(this.scene, -1, false, false);
      this.px.warmDraw(this.altScene, -1, false, true);
      for (let i = 0; i < this.acts.length; i++) {
        this.acts[i].pivot.visible = i === 0;
        this.acts[i].altPivot.visible = false;
      }
    }

    this._isHeadless = typeof navigator !== 'undefined' && !!navigator.webdriver;
    if (this.audio) {
      if (!this._isHeadless) {
        try { this.audio.init(); } catch { /* unlocked on first gesture */ }
      }
      this.audio.setMusic('none');
    }
    this._mountUi();
    this.update(0);
  }

  _mountUi() {
    const ui = this.app.ui;
    ui.clearScreen();
    const wrap = document.createElement('div');
    wrap.id = 'vignette';
    wrap.innerHTML = `
      <div class="vbar t"></div>
      <div class="vbar b"></div>
      <div class="vcap" aria-live="polite">
        <div class="vsub"></div>
        <div class="vtxt"></div>
      </div>
      <div class="vaudio">${tx(['♪ click or press a key for sound', '♪ CLICK OR PRESS A KEY FOR AUDIO'])}</div>
      <button class="vskip" data-a="skipintro" type="button">${tx(['Skip ▸▸', 'SKIP ▸▸'])}</button>
      <div class="vhint">${tx(['space / esc to skip', 'SPACE / ESC TO SKIP'])}</div>
    `;
    this._onUnlock = () => {
      if (this.audio) this.audio.init();
      this._syncAudioHint();
    };
    for (const ev of ['pointerdown', 'mousedown', 'touchstart', 'keydown']) {
      window.addEventListener(ev, this._onUnlock, { capture: true, passive: true });
    }
    wrap.addEventListener('pointerdown', (e) => {
      if (this.audio) this.audio.init();
      const btn = /** @type {HTMLElement} */ (e.target).closest('.vskip');
      if (btn) { e.preventDefault(); e.stopPropagation(); this.finish(); }
    });
    ui.overlayEl.append(wrap);
    this.el = wrap;
    this.subEl = /** @type {HTMLElement} */ (wrap.querySelector('.vsub'));
    this.txtEl = /** @type {HTMLElement} */ (wrap.querySelector('.vtxt'));
    this.audioHintEl = /** @type {HTMLElement} */ (wrap.querySelector('.vaudio'));
    this._activeCap = -1;
    this._syncAudioHint();
  }

  _syncAudioHint() {
    if (!this.audioHintEl) return;
    const running = !!(this.audio && this.audio.ctx && this.audio.ctx.state === 'running');
    const show = !this._isHeadless && !running;
    this.audioHintEl.classList.toggle('show', show);
  }

  update(dt) {
    if (this.done) return;
    this.t += dt;
    const d = this.def, t = this.t, T = d.duration;

    const inp = this.app.input;
    if (t > 0.25 && inp && (inp.pressed.has('Space') || inp.pressed.has('Enter') || inp.pressed.has('NumpadEnter') || inp.pressed.has('Escape'))) {
      this.finish();
      return;
    }
    if (t >= T) {
      this.finish();
      return;
    }

    this._syncAudioHint();
    this.score.update(t, T);
    FX_TIME.value = t * 0.68;

    if (inp && inp.padAim && (Math.abs(inp.padAim.x) > 0.05 || Math.abs(inp.padAim.y) > 0.05)) {
      this._mxT = clamp(inp.padAim.x, -1, 1);
      this._myT = clamp(inp.padAim.y, -1, 1);
    }
    this._mx = damp(this._mx, this._mxT, 3.2, dt);
    this._my = damp(this._my, this._myT, 3.2, dt);

    let actIdx = this.acts.length - 1;
    for (let i = 0; i < this.acts.length; i++) {
      if (t < this.acts[i].def.t1) { actIdx = i; break; }
    }
    const cur = this.acts[actIdx];
    const A = cur.def;
    const S = A.slip;
    const isPermSweep = !!(S && S.permanent);
    const permDone = !!(isPermSweep && !this.pureLayer && t >= S.peak);
    const useAlt = !!((A.forceAlt && !this.pureLayer) || permDone);

    // Diagonal 8x8 Bayer-dithered eclipse reveal per act (computed early so off-screen models are culled!)
    let slipK = 0;
    let sweepU = 0.5;
    if (S && !this.pureLayer && !permDone && t >= S.start && t <= S.end) {
      if (isPermSweep) {
        sweepU = clamp((t - S.start) / Math.max(0.01, S.peak - S.start), 0, 1);
        slipK = smooth(sweepU);
      } else {
        sweepU = clamp((t - S.start) / (S.end - S.start), 0, 1);
        slipK = t < S.peak
          ? smooth(clamp((t - S.start) / (S.peak - S.start), 0, 1))
          : smooth(clamp((S.end - t) / (S.end - S.peak), 0, 1));
      }
    }
    const needBoth = slipK > 0.002;
    const drawPrimary = !useAlt || needBoth;
    const drawAlt = useAlt || needBoth;

    for (let i = 0; i < this.acts.length; i++) {
      const on = i === actIdx;
      this.acts[i].pivot.visible = on && drawPrimary;
      this.acts[i].altPivot.visible = on && drawAlt;
    }

    const localT = Math.max(0, t - A.t0);
    const actSpan = Math.max(0.01, A.t1 - A.t0);
    const ak = clamp(localT / actSpan, 0, 1);
    const aEase = smooth(ak);

    const isFinale = A.piece === 'noodle_newt_emerging';
    const isReverseFinale = A.piece === 'sleeping_newt_cup';

    let zoomK = 0;
    let postOpenDrift = 0;
    let eyeOpenK = 0.92;
    if (isFinale) {
      zoomK = smoother(clamp((localT - 12.8) / 4.6, 0, 1));
      postOpenDrift = smoother(clamp((localT - 17.0) / 5.0, 0, 1));
      eyeOpenK = clamp((localT - 16.6) / 3.4, 0, 1);
    } else if (isReverseFinale) {
      // Mirror-bookend of Prologue: begin close on the open Noodle Newt eye (`zoomK = 1`), pull smoothly out to the
      // curled Newt beside the steaming teacup (`1.8..7.4s`), then gently close eyelids (`6.8..11.2s`) into peaceful rest!
      zoomK = 1 - smoother(clamp((localT - 1.8) / 5.6, 0, 1));
      eyeOpenK = 1 - smoother(clamp((localT - 6.8) / 4.4, 0, 1));
    }

    const reducedMotion = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fps = !reducedMotion && A.fps !== 0 ? (A.fps || d.objectFps || 0) : 0;
    const objT = fps > 0 ? Math.floor(localT * fps) / fps : localT;

    const groundedPiece = isFinale || isReverseFinale || A.piece === 'realistic_newt' || A.piece === 'paper_lanterns'
      || A.piece === 'hatchling_cradle' || A.piece === 'steadfast_tortoise' || A.piece === 'dutch_oven_tortoise_rest'
      || A.piece === 'sugar_giraffe' || A.piece === 'morning_toast';

    // 1. Update ONLY visible model & pivot transforms so off-screen scenes spend zero CPU or VBO uploads!
    let yaw = (isFinale || isReverseFinale) ? A.yaw0 : (A.yaw0 + objT * A.spin);
    let rx = (isFinale || isReverseFinale) ? 0 : (A.tiltX + Math.sin(objT * 0.24) * 0.020 * (1 - zoomK * 0.90));
    let rz = (isFinale || isReverseFinale) ? 0 : (A.tiltZ + Math.cos(objT * 0.20) * 0.014 * (1 - zoomK * 0.90));
    if ((isFinale || isReverseFinale) && zoomK > 0) {
      yaw = lerp(yaw, 0.305, zoomK);
      rx = lerp(rx, 0.01, zoomK);
      rz = lerp(rz, 0.0, zoomK);
    }
    const bobY = groundedPiece ? 0 : Math.sin(objT * 0.38) * 0.022;

    const poseOpts = {
      assemble: A.piece === 'ramen_bowl',
      spread: A.piece === 'ramen_bowl' ? 1 - smoother(clamp(objT / 7.8, 0, 1)) : 0,
      emerge: isFinale ? clamp((localT - 0.65) / 12.15, 0, 1) : 1.0,
      eyeOpen: eyeOpenK,
      zoom: zoomK,
    };
    if (drawPrimary) {
      cur.pivot.position.set(0, bobY, 0);
      cur.pivot.rotation.set(rx, yaw, rz);
      cur.model.update(objT, poseOpts);
    }
    if (drawAlt) {
      cur.altPivot.position.set(0, bobY, 0);
      cur.altPivot.rotation.set(rx, yaw, rz);
      cur.altModel.update(objT, poseOpts);
    }

    // Velvet cross-dissolve envelope between acts
    const fadeIn = smoother(clamp(t / 2.6, 0, 1));
    const fadeOut = smoother(clamp((T - t) / 2.8, 0, 1));
    let cutDip = 1;
    for (let i = 1; i < this.acts.length; i++) {
      const dCut = Math.abs(t - this.acts[i].def.t0);
      if (dCut < 1.50) cutDip = Math.min(cutDip, smoother(dCut / 1.50));
    }

    // 2. Compute Camera Framing & Macro Eye Zoom (push-in on 'intro', pull-out on 'epilogue')
    let vh = lerp(A.vh0, A.vh1, smoother(ak)) * (1 + (1 - cutDip) * 0.09);
    let txCam = A.tx, tyCam = A.ty, tzCam = A.tz;
    let elevDeg = lerp(A.elev0 ?? A.elev, A.elev1 ?? A.elev, smoother(ak));
    let parScale = 1.0;

    const focusModel = useAlt ? cur.altModel : cur.model;
    const focusPivot = useAlt ? cur.altPivot : cur.pivot;
    if ((isFinale || isReverseFinale) && zoomK > 0 && focusModel && focusModel.eyeFocus) {
      focusPivot.updateMatrixWorld(true);
      focusModel.eyeFocus.getWorldPosition(this._eyeWorld);
      const goalVh = isReverseFinale ? 0.78 : lerp(0.74, 0.64, postOpenDrift);
      const vhWide = isReverseFinale
        ? lerp(A.vh0, A.vh1, smoother(ak))
        : lerp(A.vh0, A.vh1, smoother(clamp(12.8 / actSpan, 0, 1)));
      vh = vhWide * Math.pow(goalVh / vhWide, zoomK);
      txCam = lerp(txCam, this._eyeWorld.x + 0.042, zoomK);
      tyCam = lerp(tyCam, this._eyeWorld.y + 0.010, zoomK);
      tzCam = lerp(tzCam, this._eyeWorld.z - 0.042, zoomK);
      elevDeg = lerp(A.elev, 7.5, zoomK);
      parScale = lerp(1.0, 0.14, zoomK);
    }

    this.px.setAngles(Math.PI / 4, (elevDeg * Math.PI) / 180);
    this.px.viewHeight = vh;
    this.px.target.set(txCam + this._mx * 0.08 * parScale, tyCam - this._my * 0.06 * parScale, tzCam);

    // 3. Dynamic Studio Key, Rim, Subsurface Fill & Zoom-Locked 2048x2048 Shadow Frustum!
    const baseSunY = this.id === 'epilogue' ? 0.62 : 0.76;
    const sunAz = (isFinale ? lerp(A.sunAz0, -0.42, clamp(localT / 17.4, 0, 1)) : lerp(A.sunAz0, A.sunAz1, aEase)) + this._mx * 0.24 * parScale;
    const sunY = clamp(lerp(baseSunY, 0.52, zoomK) - this._my * 0.10 * parScale, 0.28, 1.2);
    const shHalf = Math.max(0.55, vh * 0.95);

    const updateRig = (rig) => {
      rig.sun.userData.dir.set(Math.cos(sunAz), sunY, Math.sin(sunAz)).normalize();
      rig.sun.target.position.copy(this.px.target);
      rig.sun.target.updateMatrixWorld();
      rig.sun.position.copy(this.px.target).addScaledVector(rig.sun.userData.dir, 28);
      const sc = rig.sun.shadow.camera;
      if (Math.abs(sc.right - shHalf) > 0.01) {
        sc.left = -shHalf; sc.right = shHalf; sc.top = shHalf; sc.bottom = -shHalf;
        sc.updateProjectionMatrix();
      }
      const rimAz = sunAz + Math.PI * 0.88;
      rig.rim.position.set(this.px.target.x + Math.cos(rimAz) * 20, this.px.target.y + 10, this.px.target.z + Math.sin(rimAz) * 20);

      const L = rig.under;
      if (this.id === 'intro') {
        if (A.piece === 'ramen_bowl') {
          L.position.set(0, 0.54, 0.08);
          L.distance = 2.4;
          L.intensity = 0.52 + Math.sin(t * 2.4) * 0.08;
        } else if (A.piece === 'realistic_newt') {
          L.position.set(0.06, -0.56, 0.36);
          L.distance = 4.8;
          L.intensity = 0.48;
        } else {
          L.position.set(
            lerp(0, this._eyeWorld.x + 0.72, zoomK),
            lerp(-0.68, this._eyeWorld.y + 0.18, zoomK),
            lerp(0.22, this._eyeWorld.z + 0.78, zoomK)
          );
          L.distance = lerp(3.2, 2.4, zoomK);
          L.intensity = lerp(0.76 + Math.sin(t * 1.6) * 0.08, 0.24, smooth(zoomK));
        }
      } else if (isReverseFinale) {
        L.position.set(
          lerp(-0.45, this._eyeWorld.x + 0.72, zoomK),
          lerp(-0.78, this._eyeWorld.y + 0.18, zoomK),
          lerp(0.68, this._eyeWorld.z + 0.78, zoomK)
        );
        L.distance = lerp(4.2, 2.4, zoomK);
        L.intensity = lerp(0.42 + Math.sin(t * 1.4) * 0.05, 0.24, smooth(zoomK));
      } else {
        // Position bounce fill cleanly outside/below the sculpture so no vertices ever blow out to flat yellow!
        L.position.set(-0.35, -0.82, 0.92);
        L.distance = 5.4;
        L.intensity = 0.38 + Math.sin(t * 1.65) * 0.06;
      }
    };
    if (drawPrimary) updateRig(this.lights);
    if (drawAlt) updateRig(this.altLights);
    if (this.id === 'intro') this.px.renderer.shadowMap.needsUpdate = true;

    this.px.fx.fade = fadeIn * fadeOut * cutDip;

    const updateStars = (st) => {
      if (!st) return;
      st.far.rotation.y = -t * 0.012 + this._mx * 0.035;
      st.far.position.y = this._my * 0.10;
      st.near.rotation.y = t * 0.022 - this._mx * 0.095;
      st.near.position.y = Math.sin(t * 0.35) * 0.08 - this._my * 0.22;
      st.near.visible = zoomK < 0.65;
      for (const em of st.embers) {
        const p = (em.ySeed + t * em.spd) % 1;
        const vis = zoomK < 0.55;
        em.node.visible = vis;
        if (vis) {
          em.node.position.set(
            em.x0 + Math.sin(t * 0.55 + em.phase) * 0.18,
            lerp(-2.2, 2.2, p),
            em.z0 + Math.cos(t * 0.48 + em.phase) * 0.18
          );
          em.node.scale.setScalar(Math.max(0.01, Math.sin(p * Math.PI) * (0.75 + 0.25 * Math.sin(t * 1.8 + em.phase))));
        }
      }
    };
    if (drawPrimary) updateStars(this.stars);
    if (drawAlt) updateStars(this.altStars);

    const baseScene = useAlt ? this.altScene : this.scene;
    const baseLook = useAlt ? this.altLook : this.primaryLook;
    const otherScene = useAlt ? this.scene : this.altScene;
    const otherLook = useAlt ? this.primaryLook : this.altLook;
    if (this._activeLook !== baseLook) {
      this.px.applyLook(baseLook);
      this._activeLook = baseLook;
    }

    const activeWar = useAlt ? !this.startWar : this.startWar;
    const marketModel = this.startWar ? cur.altModel : cur.model;
    const marketVisible = this.startWar ? drawAlt : drawPrimary;
    if (marketVisible && marketModel && marketModel.mat && marketModel.mat.userData.rimColor) {
      const mSlip = isPermSweep ? Math.sin(sweepU * Math.PI) * (permDone ? 0 : 1) : slipK;
      this._rimCol.copy(this._warmRim).lerp(this._chorusRim, mSlip * 0.88);
      marketModel.mat.userData.rimColor.value.copy(this._rimCol);
      const baseRim = this.id === 'intro' ? 0.18 : 0.24;
      marketModel.mat.userData.rim.value = lerp(baseRim, 0.28, mSlip) * (1 - zoomK * 0.35);
      if (!activeWar) {
        const c0 = this.id === 'intro' ? [0.76, 0.70, 0.98] : LOOK_STILL_MARKET.rampCool;
        SHADE.cool.value.setRGB(lerp(c0[0], 0.68, mSlip * 0.6), lerp(c0[1], 0.82, mSlip * 0.6), lerp(c0[2], 1.12, mSlip * 0.6));
      }
    }

    const calm = !!(this.px.reduce && (this.px.reduce.flash || this.px.reduce.distortion));
    let alt = null;
    if (needBoth) {
      const cx = lerp(0.24, 0.76, sweepU);
      const cy = lerp(0.66, 0.34, sweepU);
      alt = {
        scene: otherScene,
        look: otherLook,
        cx,
        cy,
        r: isPermSweep ? (0.001 + slipK * 1.42) : (0.0001 + slipK * S.band),
        aspect: (window.innerWidth || 1280) / Math.max(1, window.innerHeight || 720),
        tiles: -1,
        stray: calm ? 0 : (isPermSweep ? Math.sin(sweepU * Math.PI) * 0.65 : slipK * 0.85),
        drain: isPermSweep ? 1 : 0,
        calm: 1,
      };
    }

    // Smoothly ramp bloom back in over 0.45s right as a permanent full-frame wipe settles so there is zero single-frame pop
    const savedLookBloom = baseLook.bloom;
    if (permDone && S && t - S.peak < 0.45) {
      baseLook.bloom = savedLookBloom * lerp(0.25, 1.0, smoother(clamp((t - S.peak) / 0.45, 0, 1)));
    }

    const capWar = activeWar;
    const capLayerIdx = capWar ? 1 : 0;

    let capIdx = -1;
    for (let i = 0; i < d.captions.length; i++) {
      const c = d.captions[i];
      if (t >= c.t0 && t <= c.t1) { capIdx = i; break; }
    }
    if (capIdx !== this._activeCap && this.el && this.subEl && this.txtEl) {
      this._activeCap = capIdx;
      const capEl = /** @type {HTMLElement} */ (this.el.querySelector('.vcap'));
      if (capIdx < 0) {
        capEl.classList.remove('on');
      } else {
        const c = /** @type {any} */ (d.captions[capIdx]);
        const pick = (pair) => Array.isArray(pair) ? pair[capLayerIdx] : pair;
        this.subEl.textContent = c.sub ? String(pick(c.sub)) : '';
        const words = String(pick(c.text)).trim().split(/\s+/);
        const stepMs = c.kind === 'chorus' ? 175 : 135;
        this.txtEl.innerHTML = words
          .map((w, wi) => `<span class="vw" style="transition-delay:${wi * stepMs}ms">${w.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</span>`)
          .join(' ');
        capEl.classList.remove('on');
        capEl.classList.toggle('chorus', c.kind === 'chorus');
        void capEl.offsetWidth;
        capEl.classList.add('on');
      }
    }

    this.px.render(baseScene, dt, alt);
    baseLook.bloom = savedLookBloom;
  }

  finish() {
    if (this.done) return;
    this.done = true;
    const cb = this.onDone;
    this.dispose();
    if (cb) cb();
  }

  dispose() {
    if (this._onMove) { window.removeEventListener('pointermove', this._onMove); this._onMove = null; }
    if (this._onUnlock) {
      for (const ev of ['pointerdown', 'mousedown', 'touchstart', 'keydown']) {
        window.removeEventListener(ev, this._onUnlock, true);
      }
      this._onUnlock = null;
    }
    if (this.el) { this.el.remove(); this.el = null; }
    if (this.acts) {
      for (const a of this.acts) {
        a.model.dispose();
        a.altModel.dispose();
      }
      this.acts.length = 0;
    }
    if (this.stars) { this.stars.dispose(); this.stars = null; }
    if (this.altStars) { this.altStars.dispose(); this.altStars = null; }
    if (this.px) {
      this.px.applyLook(this._restoreLook || this.primaryLook);
      this.px.setGrade(null);
      this.px.resetView();
      this.px.setAngles(this._prev.yaw, this._prev.elev);
      this.px.viewHeight = this._prev.vh;
      this.px.target.copy(this._prev.target);
      this.px.fx.fade = 1;
      this.px.fx.glitch = 0;
      this.px.fx.flash = 0;
    }
  }
}
