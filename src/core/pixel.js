// Model-to-pixel-art pipeline.
// 1. The 3D scene is drawn with an orthographic isometric camera into a small
//    render target (colour + depth), and again with a normal override.
// 2. A composite pass draws depth silhouettes + normal crease highlights,
//    colour-grades, and quantises with ordered dithering.
// 3. The result is nearest-upscaled by an integer factor. The camera snaps to
//    the texel grid and the sub-texel remainder is applied in the upscale, so
//    scrolling is smooth while every pixel stays stable.
import * as THREE from 'three';
import { FX_TIME } from '../gfx/build.js';

const VERT = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const BRIGHT_FRAG = /* glsl */`
uniform sampler2D tColor; uniform vec2 texel; varying vec2 vUv;
void main(){
  vec3 c = vec3(0.0);
  c += texture2D(tColor, vUv + texel * vec2(-0.5, -0.5)).rgb;
  c += texture2D(tColor, vUv + texel * vec2( 0.5, -0.5)).rgb;
  c += texture2D(tColor, vUv + texel * vec2(-0.5,  0.5)).rgb;
  c += texture2D(tColor, vUv + texel * vec2( 0.5,  0.5)).rgb;
  c *= 0.25;
  gl_FragColor = vec4(min(max(c - 1.05, 0.0), vec3(2.2)), 1.0);
}`;

const BLUR_FRAG = /* glsl */`
uniform sampler2D tColor; uniform vec2 dir; varying vec2 vUv;
void main(){
  vec3 c = texture2D(tColor, vUv).rgb * 0.227;
  c += (texture2D(tColor, vUv + dir * 1.385).rgb + texture2D(tColor, vUv - dir * 1.385).rgb) * 0.316;
  c += (texture2D(tColor, vUv + dir * 3.231).rgb + texture2D(tColor, vUv - dir * 3.231).rgb) * 0.0703;
  gl_FragColor = vec4(c, 1.0);
}`;

const COMPOSE_FRAG = /* glsl */`
uniform sampler2D tColor; uniform sampler2D tDepth; uniform sampler2D tNormal;
uniform vec2 texel; uniform float depthRange;
uniform vec3 outlineColor; uniform float outlineMix; uniform float creaseAmt;
uniform vec3 tint; uniform vec3 lift; uniform float sat; uniform float contrast;
uniform float levels; uniform float ditherAmt;
uniform float sticker; uniform vec3 stickerColor;
uniform vec3 atmo; uniform vec3 atmoColor; uniform vec2 camOff; uniform float atime; uniform float ppuV;
varying vec2 vUv;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
float gd(vec2 uv){ return texture2D(tDepth, uv).r * depthRange; }
vec3 gn(vec2 uv){ return texture2D(tNormal, uv).rgb * 2.0 - 1.0; }
float bayer(vec2 p){
  vec2 q = floor(mod(p, 4.0));
  float i = q.x + q.y * 4.0;
  float v = 0.0;
  if (i < 0.5) v = 0.0; else if (i < 1.5) v = 8.0; else if (i < 2.5) v = 2.0; else if (i < 3.5) v = 10.0;
  else if (i < 4.5) v = 12.0; else if (i < 5.5) v = 4.0; else if (i < 6.5) v = 14.0; else if (i < 7.5) v = 6.0;
  else if (i < 8.5) v = 3.0; else if (i < 9.5) v = 11.0; else if (i < 10.5) v = 1.0; else if (i < 11.5) v = 9.0;
  else if (i < 12.5) v = 15.0; else if (i < 13.5) v = 7.0; else if (i < 14.5) v = 13.0; else v = 5.0;
  return v / 16.0 - 0.47;
}
void main(){
  vec4 c0 = texture2D(tColor, vUv);
  vec3 col = c0.rgb;
  float d = gd(vUv); vec3 n = gn(vUv);
  float dsum = 0.0; float nsum = 0.0;
  vec2 o[4];
  o[0] = vec2(texel.x, 0.0); o[1] = vec2(-texel.x, 0.0); o[2] = vec2(0.0, texel.y); o[3] = vec2(0.0, -texel.y);
  for (int i = 0; i < 4; i++) {
    float dn = gd(vUv + o[i]);
    vec3 nn = gn(vUv + o[i]);
    dsum += clamp(dn - d, 0.0, 1.0);
    float side = smoothstep(-0.02, 0.02, dot(n - nn, vec3(0.61, 1.0, 0.37)));
    nsum += (1.0 - dot(n, nn)) * side * step(abs(dn - d), 0.3);
  }
  float dEdge = smoothstep(0.22, 0.34, dsum);
  float nEdge = smoothstep(0.25, 0.7, nsum) * (1.0 - dEdge);
  col = mix(col, col * outlineColor, dEdge * outlineMix);
  col += col * nEdge * creaseAmt;
  // sticker rim: a warm-white border just outside every character silhouette
  if (sticker > 0.0 && abs(c0.a - 0.5) > 0.1) {
    float rim = 0.0;
    for (int i = 0; i < 8; i++) {
      float an = float(i) * 0.7853982;
      vec2 dir = vec2(cos(an), sin(an)) * texel;
      for (int k = 1; k <= 2; k++) {
        vec2 uv2 = vUv + dir * float(k);
        if (abs(texture2D(tColor, uv2).a - 0.5) < 0.1 && gd(uv2) < d - 0.4) rim = 1.0;
      }
    }
    col = mix(col, stickerColor, rim * sticker);
  }
  // atmosphere, anchored to the world so it drifts across the ground rather than the screen
  if (atmo.x + atmo.y + atmo.z > 0.0) {
    vec2 wp = (vUv / texel) / ppuV + camOff;
    float cn = vnoise(wp * 0.09 + vec2(atime * 0.03, atime * 0.017)) * 0.65 + vnoise(wp * 0.21 - vec2(atime * 0.02, 0.0)) * 0.35;
    col *= 1.0 - atmo.x * smoothstep(0.5, 0.68, cn);
    float sh = sin(wp.x * 0.42 + wp.y * 0.26 + atime * 0.1) * 0.5 + 0.5;
    col += vec3(1.0, 0.9, 0.66) * atmo.y * smoothstep(0.82, 0.98, sh) * (0.6 + 0.4 * vnoise(wp * 0.3));
    float fg = vnoise(wp * 0.06 - vec2(atime * 0.04, atime * 0.01)) * 0.7 + vnoise(wp * 0.17 + vec2(atime * 0.03, 0.0)) * 0.3;
    col = mix(col, atmoColor, atmo.z * smoothstep(0.42, 0.74, fg));
  }
  col = min(col, vec3(1.0));
  col = pow(col, vec3(1.0 / 2.2));
  col *= tint;
  float l = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(l), col, sat);
  col = (col - 0.5) * contrast + 0.5 + lift;
  float b = bayer(gl_FragCoord.xy);
  col = floor(clamp(col, 0.0, 1.0) * levels + 0.5 + b * ditherAmt) / levels;
  gl_FragColor = vec4(col, 1.0);
}`;

const FINAL_FRAG = /* glsl */`
uniform sampler2D tComp; uniform sampler2D tBloom; uniform sampler2D tCompB; uniform vec4 wipe;
uniform vec2 screenTexels; uniform vec2 compSize; uniform vec2 frac;
uniform float bloom; uniform float vignette; uniform float time;
uniform float glitch; uniform float flash; uniform float hurt; uniform vec3 hurtColor; uniform float fade;
uniform float scan; uniform float grain; uniform float aber;
varying vec2 vUv;
float hash(float n){ return fract(sin(n) * 43758.5453); }
void main(){
  vec2 sp = vUv;
  float tear = 0.0;
  if (glitch > 0.0) {
    float band = floor(sp.y * 26.0 + time * 9.0);
    float r = hash(band + floor(time * 14.0) * 7.13);
    tear = (r > 1.0 - glitch * 0.55) ? (hash(band * 3.7 + time) - 0.5) * 0.16 * glitch : 0.0;
    sp.x += tear;
  }
  vec2 uv = (sp * screenTexels + 1.0 + frac) / compSize;
  vec3 col = texture2D(tComp, uv).rgb;
  if (glitch > 0.0 || aber > 0.0) {
    float sh = glitch * 0.006 + abs(tear) * 0.4 + aber * (0.4 + length(vUv - 0.5) * 2.0);
    col.r = texture2D(tComp, uv + vec2(sh, 0.0)).r;
    col.b = texture2D(tComp, uv - vec2(sh, 0.0)).b;
    float n = hash(floor(sp.y * 180.0) + floor(sp.x * 320.0) * 1.7 + time * 60.0);
    col = mix(col, vec3(n), glitch * 0.09);
  }
  if (wipe.z > 0.0) {
    vec2 dv = (vUv - wipe.xy) * vec2(wipe.w, 1.0);
    float dd = length(dv), an = atan(dv.y, dv.x);
    float edge = wipe.z * (1.0 + 0.07 * sin(an * 7.0 + time * 5.0) + 0.09 * (hash(floor(an * 16.0) + floor(time * 14.0) * 3.1) - 0.5));
    if (dd < edge) col = texture2D(tCompB, uv).rgb;
    float band = abs(dd - edge);
    if (band < 0.012) col = mix(vec3(0.75, 1.0, 0.9), vec3(1.0, 0.3, 0.2), step(0.5, hash(floor(an * 40.0) + floor(time * 20.0))));
    else if (band < 0.04 && dd > edge) col = mix(col, col.gbr, 0.6);
  }
  vec3 bl = texture2D(tBloom, uv).rgb;
  col += sqrt(bl) * bloom;
  col += (hash(floor(vUv.x * screenTexels.x) * 1.13 + floor(vUv.y * screenTexels.y) * 71.7 + floor(time * 24.0) * 3.1) - 0.5) * grain;
  float line = 1.0 - scan * 0.5 * step(0.5, fract(sp.y * screenTexels.y * 0.5));
  col *= line;
  vec2 v = vUv - 0.5;
  float vg = smoothstep(0.35, 0.95, length(v * vec2(1.0, 1.15)));
  col *= 1.0 - vg * vignette;
  col = mix(col, hurtColor, hurt * smoothstep(0.25, 0.8, length(v)) );
  col = mix(col, vec3(1.0), flash);
  col *= fade;
  gl_FragColor = vec4(col, 1.0);
}`;

export class PixelRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false }));
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.BasicShadowMap;
    r.shadowMap.autoUpdate = false;
    r.setPixelRatio(1);

    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 400);
    this.elev = (30 * Math.PI) / 180;
    this.yaw = Math.PI / 4;
    this.viewDir = new THREE.Vector3();
    this.setAngles(this.yaw, this.elev);
    this.target = new THREE.Vector3();
    this.viewHeight = 22; // world units visible vertically
    this.targetRows = 450; // internal resolution (rows of art pixels)
    this.camDist = 160;
    this.depthRange = 399;
    this.frac = new THREE.Vector2();
    this.right = new THREE.Vector3();
    this.up = new THREE.Vector3();
    this.fwd = new THREE.Vector3();

    this.fx = { glitch: 0, flash: 0, hurt: 0, fade: 1, time: 0 };

    const mk = (type, filter, depth) => {
      const rt = new THREE.WebGLRenderTarget(4, 4, { type, minFilter: filter, magFilter: filter, depthBuffer: depth, stencilBuffer: false });
      rt.texture.generateMipmaps = false;
      return rt;
    };
    this.rtColor = mk(THREE.HalfFloatType, THREE.NearestFilter, true);
    this.rtColor.depthTexture = new THREE.DepthTexture(4, 4);
    this.rtColor.depthTexture.type = THREE.UnsignedIntType;
    this.rtNormal = mk(THREE.UnsignedByteType, THREE.NearestFilter, true);
    this.rtComp = mk(THREE.UnsignedByteType, THREE.NearestFilter, false);
    this.rtCompB = mk(THREE.UnsignedByteType, THREE.NearestFilter, false);
    this.rtB1 = mk(THREE.HalfFloatType, THREE.LinearFilter, false);
    this.rtB2 = mk(THREE.HalfFloatType, THREE.LinearFilter, false);
    this.colorLinear = this.rtColor.texture;

    this.normalMat = new THREE.MeshNormalMaterial();
    const sm = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
    this.brightMat = sm(BRIGHT_FRAG, { tColor: { value: null }, texel: { value: new THREE.Vector2() } });
    this.blurMat = sm(BLUR_FRAG, { tColor: { value: null }, dir: { value: new THREE.Vector2() } });
    this.composeMat = sm(COMPOSE_FRAG, {
      tColor: { value: null }, tDepth: { value: null }, tNormal: { value: null },
      texel: { value: new THREE.Vector2() }, depthRange: { value: this.depthRange },
      outlineColor: { value: new THREE.Color(0.12, 0.1, 0.16) }, outlineMix: { value: 0.9 }, creaseAmt: { value: 0.4 },
      tint: { value: new THREE.Color(1, 1, 1) }, lift: { value: new THREE.Color(0, 0, 0) },
      sat: { value: 1 }, contrast: { value: 1 }, levels: { value: 40 }, ditherAmt: { value: 0.45 },
      sticker: { value: 0 }, stickerColor: { value: new THREE.Color(1.0, 0.94, 0.84) },
      atmo: { value: new THREE.Vector3() }, atmoColor: { value: new THREE.Color(0x3a5a50) }, camOff: { value: new THREE.Vector2() }, atime: { value: 0 }, ppuV: { value: 20 },
    });
    this.finalMat = sm(FINAL_FRAG, {
      tComp: { value: null }, tBloom: { value: null }, tCompB: { value: null }, wipe: { value: new THREE.Vector4(0, 0, 0, 1) },
      screenTexels: { value: new THREE.Vector2() }, compSize: { value: new THREE.Vector2() }, frac: { value: new THREE.Vector2() },
      bloom: { value: 0.85 }, vignette: { value: 0.35 }, time: { value: 0 },
      glitch: { value: 0 }, flash: { value: 0 }, hurt: { value: 0 }, hurtColor: { value: new THREE.Color(0.7, 0.05, 0.05) },
      fade: { value: 1 }, scan: { value: 0 }, grain: { value: 0 }, aber: { value: 0 },
    });
    this.fsScene = new THREE.Scene();
    this.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.fsQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.finalMat);
    this.fsQuad.frustumCulled = false;
    this.fsScene.add(this.fsQuad);

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  setAngles(yaw, elev) {
    this.yaw = yaw; this.elev = elev;
    this.viewDir.set(Math.cos(elev) * Math.sin(yaw), Math.sin(elev), Math.cos(elev) * Math.cos(yaw));
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.max(64, Math.floor(window.innerWidth * dpr));
    const H = Math.max(64, Math.floor(window.innerHeight * dpr));
    this.W = W; this.H = H;
    this.scale = Math.max(1, Math.round(H / this.targetRows));
    this.iw = Math.ceil(W / this.scale);
    this.ih = Math.ceil(H / this.scale);
    this.renderer.setSize(W, H, false);
    const w = this.iw + 2, h = this.ih + 2;
    this.rtColor.setSize(w, h);
    this.rtNormal.setSize(w, h);
    this.rtComp.setSize(w, h);
    this.rtCompB.setSize(w, h);
    const bw = Math.max(2, w >> 1), bh = Math.max(2, h >> 1);
    this.rtB1.setSize(bw, bh);
    this.rtB2.setSize(bw, bh);
    this.composeMat.uniforms.texel.value.set(1 / w, 1 / h);
    this.brightMat.uniforms.texel.value.set(1 / w, 1 / h);
    this.finalMat.uniforms.compSize.value.set(w, h);
    this.finalMat.uniforms.screenTexels.value.set(W / this.scale, H / this.scale);
    this.bloomTexel = new THREE.Vector2(1 / bw, 1 / bh);
  }

  setQuality(rows) { this.targetRows = rows; this.resize(); }

  get ppu() { return this.ih / this.viewHeight; }

  applyLook(look) {
    const u = this.composeMat.uniforms;
    u.outlineColor.value.set(look.outline ?? 0x1c1826);
    u.outlineMix.value = look.outlineMix ?? 0.9;
    u.creaseAmt.value = look.crease ?? 0.4;
    u.tint.value.setRGB(...(look.tint ?? [1, 1, 1]));
    u.lift.value.setRGB(...(look.lift ?? [0, 0, 0]));
    u.sat.value = look.sat ?? 1;
    u.contrast.value = look.contrast ?? 1;
    u.levels.value = look.levels ?? 40;
    u.sticker.value = look.sticker ?? 0;
    u.atmo.value.set(...(look.atmo ?? [0, 0, 0]));
    u.atmoColor.value.set(look.atmoColor ?? 0x3a5a50);
    this._look = look;
    this.finalMat.uniforms.bloom.value = look.bloom ?? 0.85;
    this.finalMat.uniforms.vignette.value = look.vignette ?? 0.35;
    this.finalMat.uniforms.scan.value = look.scan ?? 0;
    this.finalMat.uniforms.grain.value = look.grain ?? 0;
    this.finalMat.uniforms.aber.value = look.aber ?? 0;
    this.finalMat.uniforms.hurtColor.value.set(look.hurt ?? 0xb30d0d);
  }

  _updateCamera() {
    const cam = this.camera;
    const ppu = this.ppu;
    const hw = (this.iw + 2) / 2 / ppu, hh = (this.ih + 2) / 2 / ppu;
    cam.left = -hw; cam.right = hw; cam.top = hh; cam.bottom = -hh;
    cam.near = 1; cam.far = 1 + this.depthRange;
    cam.position.copy(this.target).addScaledVector(this.viewDir, this.camDist);
    cam.lookAt(this.target);
    cam.updateMatrixWorld();
    const e = cam.matrixWorld.elements;
    this.right.set(e[0], e[1], e[2]);
    this.up.set(e[4], e[5], e[6]);
    this.fwd.set(-e[8], -e[9], -e[10]);
    const px = cam.position.dot(this.right), py = cam.position.dot(this.up);
    const sx = Math.round(px * ppu) / ppu, sy = Math.round(py * ppu) / ppu;
    cam.position.addScaledVector(this.right, sx - px).addScaledVector(this.up, sy - py);
    this.frac.set((px - sx) * ppu, (py - sy) * ppu);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }

  _pass(mat, target) {
    this.fsQuad.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.fsScene, this.fsCam);
  }

  // Run the scene through colour, normal, (bloom) and composite passes into `comp`.
  _scenePasses(scene, comp, bloom) {
    const r = this.renderer, cam = this.camera;
    r.shadowMap.needsUpdate = true;
    cam.layers.set(0); cam.layers.enable(1);
    r.setRenderTarget(this.rtColor);
    r.render(scene, cam);

    const bg = scene.background;
    scene.background = null;
    scene.overrideMaterial = this.normalMat;
    cam.layers.set(0);
    r.setClearColor(0x8080ff, 1);
    r.setRenderTarget(this.rtNormal);
    r.render(scene, cam);
    scene.overrideMaterial = null;
    scene.background = bg;
    cam.layers.enable(1);

    if (bloom) {
      this.brightMat.uniforms.tColor.value = this.rtColor.texture;
      this._pass(this.brightMat, this.rtB1);
      const bu = this.blurMat.uniforms;
      for (let i = 0; i < 2; i++) {
        const s = i === 0 ? 1 : 2.2;
        bu.tColor.value = this.rtB1.texture; bu.dir.value.set(this.bloomTexel.x * s, 0);
        this._pass(this.blurMat, this.rtB2);
        bu.tColor.value = this.rtB2.texture; bu.dir.value.set(0, this.bloomTexel.y * s);
        this._pass(this.blurMat, this.rtB1);
      }
    }
    const cu = this.composeMat.uniforms;
    cu.tColor.value = this.rtColor.texture;
    cu.tDepth.value = this.rtColor.depthTexture;
    cu.tNormal.value = this.rtNormal.texture;
    cu.depthRange.value = this.depthRange;
    cu.atime.value = this.fx.time;
    cu.ppuV.value = this.ppu;
    cu.camOff.value.set(cam.position.dot(this.right), cam.position.dot(this.up));
    this._pass(this.composeMat, comp);
  }

  // alt = { scene, look, cx, cy, r, aspect }: a second scene revealed inside a spreading circle.
  render(scene, dt = 0.016, alt = null) {
    this.fx.time += dt;
    FX_TIME.value = this.fx.time;
    this._updateCamera();
    const fu = this.finalMat.uniforms;
    if (alt && alt.r > 0) {
      const keep = this._look;
      this.applyLook(alt.look);
      this._scenePasses(alt.scene, this.rtCompB, false);
      if (keep) this.applyLook(keep);
      fu.wipe.value.set(alt.cx, alt.cy, alt.r, alt.aspect);
    } else fu.wipe.value.set(0, 0, 0, 1);
    this._scenePasses(scene, this.rtComp, true);

    fu.tComp.value = this.rtComp.texture;
    fu.tCompB.value = this.rtCompB.texture;
    fu.tBloom.value = this.rtB1.texture;
    fu.frac.value.copy(this.frac);
    fu.time.value = this.fx.time;
    fu.glitch.value = this.fx.glitch;
    fu.flash.value = this.fx.flash;
    fu.hurt.value = this.fx.hurt;
    fu.fade.value = this.fx.fade;
    this._pass(this.finalMat, null);
  }

  // Mouse position (client px) -> point on the horizontal plane y = planeY.
  screenToGround(cx, cy, planeY, out) {
    const rect = this.canvas.getBoundingClientRect();
    const nx = ((cx - rect.left) / rect.width) * 2 - 1;
    const ny = -(((cy - rect.top) / rect.height) * 2 - 1);
    const ppu = this.ppu;
    const hw = (this.W / this.scale) / 2 / ppu, hh = (this.H / this.scale) / 2 / ppu;
    const o = out.copy(this.camera.position)
      .addScaledVector(this.right, nx * hw + this.frac.x / ppu)
      .addScaledVector(this.up, ny * hh + this.frac.y / ppu);
    const t = (planeY - o.y) / this.fwd.y;
    return o.addScaledVector(this.fwd, t);
  }

  // World point -> client px.
  worldToScreen(v, out) {
    const rect = this.canvas.getBoundingClientRect();
    const ppu = this.ppu;
    const dx = v.x - this.camera.position.x, dy = v.y - this.camera.position.y, dz = v.z - this.camera.position.z;
    const sx = dx * this.right.x + dy * this.right.y + dz * this.right.z - this.frac.x / ppu;
    const sy = dx * this.up.x + dy * this.up.y + dz * this.up.z - this.frac.y / ppu;
    const hw = (this.W / this.scale) / 2 / ppu, hh = (this.H / this.scale) / 2 / ppu;
    out.x = rect.left + (sx / hw * 0.5 + 0.5) * rect.width;
    out.y = rect.top + (-sy / hh * 0.5 + 0.5) * rect.height;
    return out;
  }
}
