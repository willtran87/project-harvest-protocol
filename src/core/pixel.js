// @ts-check
// Model-to-pixel-art pipeline.
// 1. The 3D scene is drawn with an orthographic isometric camera into a small
//    render target (colour + depth), and again with a normal override.
// 2. A composite pass draws depth silhouettes + normal crease highlights,
//    colour-grades, and quantises with ordered dithering.
// 3. The result is nearest-upscaled by an integer factor. The camera snaps to
//    the texel grid and the sub-texel remainder is applied in the upscale, so
//    scrolling is smooth while every pixel stays stable.
import * as THREE from 'three';
import './three-patches.js'; // every change made to three itself, pinned to its version, with a boot self-test
import { FX_TIME, SHADE } from '../gfx/build.js';
import { LightRig, GRADES } from '../gfx/lights.js';

// ---- one-pass colour + normal -------------------------------------------------------------------
// The colour target carries a second attachment that receives the view-space normal, so the scene is drawn once
// instead of once for colour and once more with a normal override. Every material therefore writes a second output:
// the built-in ones are patched here at the shader-library level, custom ShaderMaterials through the prototype hook.
// Blended materials write (1,1,1,0), which leaves the normal underneath untouched under normal and additive blending.
const N_DECL = `
layout(location = 1) out highp vec4 hpNormalOut;
`;
const N_SKIP = `#ifdef OPAQUE
 hpNormalOut = vec4(0.5, 0.5, 1.0, 1.0);
#else
 hpNormalOut = vec4(1.0, 1.0, 1.0, 0.0);
#endif
`;
const N_LIT = `#ifdef OPAQUE
 hpNormalOut = vec4(normal * 0.5 + 0.5, 1.0);
#else
 hpNormalOut = vec4(1.0, 1.0, 1.0, 0.0);
#endif
`;
const N_VARY = `#ifdef OPAQUE
 { vec3 hpN = normalize(vHpN);
#ifdef DOUBLE_SIDED
 hpN *= gl_FrontFacing ? 1.0 : -1.0;
#endif
 hpNormalOut = vec4(hpN * 0.5 + 0.5, 1.0); }
#else
 hpNormalOut = vec4(1.0, 1.0, 1.0, 0.0);
#endif
`;
const N_VERT = `
#ifdef USE_SKINNING
 vHpN = transformedNormal;
#else
 { vec3 hpN = normal;
#ifdef USE_INSTANCING
 { mat3 hpM = mat3(instanceMatrix); hpN /= vec3(dot(hpM[0], hpM[0]), dot(hpM[1], hpM[1]), dot(hpM[2], hpM[2])); hpN = hpM * hpN; }
#endif
 vHpN = normalMatrix * hpN; }
#endif
`;
const endMain = (src, code) => { const i = src.lastIndexOf(`}`); return i < 0 ? src : src.slice(0, i) + code + `}` + src.slice(i + 1); };
const nPatched = (src) => src.indexOf(`hpNormalOut`) >= 0;
{
  const L = THREE.ShaderLib;
  for (const k of [`lambert`, `toon`, `phong`, `standard`, `physical`, `matcap`]) if (L[k] && !nPatched(L[k].fragmentShader)) L[k].fragmentShader = N_DECL + endMain(L[k].fragmentShader, N_LIT);
  for (const k of [`points`, `sprite`, `dashed`, `shadow`]) if (L[k] && !nPatched(L[k].fragmentShader)) L[k].fragmentShader = N_DECL + endMain(L[k].fragmentShader, N_SKIP);
  if (L.basic && !nPatched(L.basic.fragmentShader)) {
    L.basic.vertexShader = `varying vec3 vHpN;
` + endMain(L.basic.vertexShader, N_VERT);
    L.basic.fragmentShader = N_DECL + `varying vec3 vHpN;
` + endMain(L.basic.fragmentShader, N_VARY);
  }
  /** @this {any} @param {any} sh */
  const hpPatchShader = function (sh) {
    if (this.isRawShaderMaterial || nPatched(sh.fragmentShader) || sh.vertexShader.indexOf(`vHpN`) >= 0) return;
    if (this.transparent || this.blending !== THREE.NormalBlending) {
      sh.fragmentShader = N_DECL + endMain(sh.fragmentShader, N_SKIP);
      return;
    }
    sh.vertexShader = `varying vec3 vHpN;
` + endMain(sh.vertexShader, N_VERT);
    sh.fragmentShader = N_DECL + `varying vec3 vHpN;
` + endMain(sh.fragmentShader, N_VARY);
  };
  Object.defineProperty(THREE.ShaderMaterial.prototype, 'onBeforeCompile', {
    configurable: true,
    /** @this {any} */
    get() { return this._hpOBC || hpPatchShader; },
    /** @this {any} @param {any} fn */
    set(fn) {
      if (typeof fn !== 'function' || fn === hpPatchShader) { this._hpOBC = null; return; }
      /** @this {any} @param {any} sh @param {any} renderer */
      const wrapped = function (sh, renderer) {
        fn.call(this, sh, renderer);
        hpPatchShader.call(this, sh);
      };
      wrapped.toString = () => fn.toString();
      this._hpOBC = wrapped;
    },
  });
}

// ---- scene-graph bookkeeping ---------------------------------------------------------------------
// The lazy-matrix and held-subtree patches to Object3D live in ./three-patches.js (imported above), with the three version
// they were written for and a self-test that runs at boot. The shader patch just above stays here beside its GLSL.

// ---- dithered shadow edge ------------------------------------------------------------------------
// The hard shadow test is replaced by five taps whose average is thresholded against a 4x4 ordered matrix, so the
// edge of every cast shadow breaks into a one-to-two pixel checker fringe instead of a staircase. The result is still
// strictly lit-or-shadowed per pixel. The pattern offset (which keeps the fringe anchored to the world while the camera
// scrolls) and the on/off switch ride in on the light's otherwise unused shadow radius: 16 + ox + 4 * oy, or below 16 = off.
{
  const C = THREE.ShaderChunk, key = 'shadowmap_pars_fragment';
  { // only faces turned well toward the sun take the fringe: on a face lying along the light the extra taps would
    // straddle its own slope and stipple the whole face instead of an edge
    const k2 = 'lights_fragment_begin', from = 'directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ]';
    if (C[k2].indexOf(from) >= 0) C[k2] = C[k2].replace(from, '( dot( geometryNormal, directLight.direction ) > 0.3 ? directionalLightShadow.shadowRadius : 1.0 ), vDirectionalShadowCoord[ i ]');
    const plRe = /(pointLight = pointLights\[ i \];\s*)(getPointLightInfo[\s\S]+?RE_Direct\( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight \);)/;
    if (C[k2].indexOf('hpLV') < 0 && plRe.test(C[k2])) {
      C[k2] = C[k2].replace(plRe, `$1if ( dot( pointLight.color, pointLight.color ) > 0.0 ) { vec3 hpLV = pointLight.position - geometryPosition; if ( pointLight.distance <= 0.0 || dot( hpLV, hpLV ) < pointLight.distance * pointLight.distance ) { $2 } }`);
    }
    const kg = 'gradientmap_pars_fragment';
    if (C[kg] && C[kg].indexOf('hpGradU') < 0) {
      C[kg] = `#ifdef USE_GRADIENTMAP
\tuniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
\tfloat hpGradU = dot( normal, lightDirection ) * 0.5 + 0.5;
\t#ifdef USE_GRADIENTMAP
\t\treturn vec3( texture2D( gradientMap, vec2( hpGradU, 0.0 ) ).r );
\t#else
\t\treturn vec3( hpGradU < 0.5 ? ( hpGradU < 0.25 ? ( 96.0 / 255.0 ) : ( 158.0 / 255.0 ) ) : ( hpGradU < 0.75 ? ( 214.0 / 255.0 ) : 1.0 ) );
\t#endif
}`;
    }
  }
  const re = /shadow = texture2DCompare\( shadowMap, shadowCoord\.xy, shadowCoord\.z \);(\s*#endif\s*\}\s*return mix\( 1\.0, shadow, shadowIntensity \);)/;
  if (C[key].indexOf('hpShB') < 0 && re.test(C[key])) {
    C[key] = `
float hpShB( vec2 p ) { ivec2 q = ivec2( mod( p, 4.0 ) ); const int m[16] = int[16]( 0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5 ); return ( float( m[ q.x + q.y * 4 ] ) + 0.5 ) / 16.0; }
` + C[key].replace(re, `if ( shadowRadius >= 16.0 ) {
				float hpR = shadowRadius - 16.0; vec2 hpO = vec2( mod( hpR, 4.0 ), floor( hpR / 4.0 ) ); vec2 hpT = 0.65 / shadowMapSize;
				float hpTh = hpShB( gl_FragCoord.xy + hpO ) * 6.0;
				float hpA = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z ) * 2.0
					+ texture2DCompare( shadowMap, shadowCoord.xy + hpT * vec2( 1.0, 0.5 ), shadowCoord.z );
				if ( hpA >= hpTh ) shadow = 1.0;
				else if ( hpA + 3.0 < hpTh ) shadow = 0.0;
				else {
					hpA += texture2DCompare( shadowMap, shadowCoord.xy + hpT * vec2( -0.5, 1.0 ), shadowCoord.z )
						+ texture2DCompare( shadowMap, shadowCoord.xy + hpT * vec2( -1.0, -0.5 ), shadowCoord.z );
					if ( hpA < hpTh && hpA + 1.0 >= hpTh ) hpA += texture2DCompare( shadowMap, shadowCoord.xy + hpT * vec2( 0.5, -1.0 ), shadowCoord.z );
					shadow = step( hpTh, hpA );
				}
			} else shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );$1`);
  }
}

const VERT = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const BRIGHT_FRAG = /* glsl */`
uniform sampler2D tColor; uniform vec2 texel; uniform float thresh; varying vec2 vUv;
void main(){
  vec3 c = vec3(0.0);
  c += texture2D(tColor, vUv + texel * vec2(-0.5, -0.5)).rgb;
  c += texture2D(tColor, vUv + texel * vec2( 0.5, -0.5)).rgb;
  c += texture2D(tColor, vUv + texel * vec2(-0.5,  0.5)).rgb;
  c += texture2D(tColor, vUv + texel * vec2( 0.5,  0.5)).rgb;
  c *= 0.25;
  gl_FragColor = vec4(min(max(c - thresh, 0.0), vec3(2.2)), 1.0);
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
uniform float outlineSoft; uniform float cloud; uniform vec4 shaft; uniform vec3 shaftSw; uniform vec4 shaftDir; uniform vec3 todTint;
uniform vec2 pixOff; uniform vec3 outlineHue; uniform float innerAmt; uniform vec2 bgK; uniform float creaseK;
varying vec2 vUv;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
float gd(vec2 uv){ return texture2D(tDepth, uv).r * depthRange; }
vec3 gn(vec2 uv){ return texture2D(tNormal, uv).rgb * 2.0 - 1.0; }
float bayer(vec2 p){
  ivec2 q = ivec2(mod(p, 4.0));
  const int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return float(m[q.x + q.y * 4]) * 0.0625 - 0.47;
}
void main(){
  vec4 c0 = texture2D(tColor, vUv);
  vec3 col = c0.rgb;
  float d = gd(vUv); vec3 n = gn(vUv);
  float dsum = 0.0; float nsum = 0.0; float isum = 0.0; float csum = 0.0; float lapx = -2.0 * d; float lapy = -2.0 * d;
  float isChar = step(c0.a, 0.75);
  bool innerOn = innerAmt > 0.0 && isChar > 0.5;
  float m0 = 0.0; vec3 h0 = vec3(0.0);
  if (innerOn) { m0 = max(c0.r, max(c0.g, c0.b)); h0 = c0.rgb / max(m0, 0.02); }
  vec2 o[4];
  o[0] = vec2(texel.x, 0.0); o[1] = vec2(-texel.x, 0.0); o[2] = vec2(0.0, texel.y); o[3] = vec2(0.0, -texel.y);
  float dnArr[4];
  for (int i = 0; i < 4; i++) {
    float dn = gd(vUv + o[i]);
    dnArr[i] = dn;
    dsum += clamp(dn - d, 0.0, 1.0);
    float dd = abs(dn - d);
    if (dd <= 0.3) {
      vec3 nn = gn(vUv + o[i]);
      float side = smoothstep(-0.02, 0.02, dot(n - nn, vec3(0.61, 1.0, 0.37)));
      float nd = 1.0 - dot(n, nn);
      nsum += nd * side;
      csum += nd * (1.0 - side); // the far side of a hard crease, for the inner line below
    }
    if (i < 2) lapx += dn; else lapy += dn;
    // inner line: where two differently coloured parts of one frame meet, the darker side gets a line
    if (innerOn && dd < 0.25) { vec4 cn = texture2D(tColor, vUv + o[i]); float mn = max(cn.r, max(cn.g, cn.b)); if (cn.a < 0.75 && m0 < mn) isum += step(0.3, distance(h0, cn.rgb / max(mn, 0.02))); }
  }
  float dEdge = smoothstep(0.22, 0.34, dsum);
  float nEdge = smoothstep(0.25, 0.7, nsum) * (1.0 - dEdge);
  // inner lines between same-coloured parts of a frame: a small step in depth (one plate lying on another) or a hard
  // crease. The step test is a second difference, so a sloping face reads as flat; faces seen edge-on and the gentle
  // facets of a rounded part stay below the thresholds, which is what keeps curved surfaces free of speckle.
  float cEdge = 0.0;
  if (creaseK > 0.0 && isChar > 0.5) cEdge = max(smoothstep(0.045, 0.09, max(lapx, lapy)) * step(0.35, n.z), smoothstep(0.7, 1.0, csum)) * creaseK;
  { // the outline is a darker, hue-shifted shade of whatever it borders, never plain black
    float ol = dot(col, vec3(0.3, 0.59, 0.11));
    vec3 oc = mix(col * outlineColor, outlineHue * (0.05 + ol * 0.5), 0.35);
    col = mix(col, oc, dEdge * outlineMix * outlineSoft);
    col = mix(col, mix(col * outlineColor, oc, 0.5) * 1.5, max(min(1.0, isum), cEdge * 0.55) * (1.0 - dEdge) * innerAmt);
  }
  col += col * nEdge * creaseAmt;
  // sticker rim: a warm-white border just outside every character silhouette (rtColor uses NearestFilter: k=1 & k=2 diagonals share (±1,±1))
  if (sticker > 0.0 && abs(c0.a - 0.5) > 0.1) {
    float rim = 0.0;
    float dThr = d - 0.4;
    for (int i = 0; i < 4; i++) {
      if (dnArr[i] < dThr && abs(texture2D(tColor, vUv + o[i]).a - 0.5) < 0.1) { rim = 1.0; break; }
    }
    if (rim < 0.5) {
      const vec2 OFF8[8] = vec2[8](
        vec2(2.0, 0.0), vec2(-2.0, 0.0), vec2(0.0, 2.0), vec2(0.0, -2.0),
        vec2(1.0, 1.0), vec2(-1.0, 1.0), vec2(-1.0, -1.0), vec2(1.0, -1.0)
      );
      for (int i = 0; i < 8; i++) {
        vec2 uv2 = vUv + OFF8[i] * texel;
        if (gd(uv2) < dThr && abs(texture2D(tColor, uv2).a - 0.5) < 0.1) { rim = 1.0; break; }
      }
    }
    col = mix(col, stickerColor, rim * sticker);
  }
  // atmosphere, anchored to the world so it drifts across the ground rather than the screen
  bool hasAtmo = (atmo.x + atmo.y + atmo.z) > 0.0;
  bool hasSky = cloud > 0.0 || shaft.x > 0.0;
  if (hasAtmo || hasSky) {
    vec2 wp = (vUv / texel) / ppuV + camOff;
    if (hasAtmo) {
      if (atmo.x > 0.0) {
        float c1 = vnoise(wp * 0.09 + vec2(atime * 0.03, atime * 0.017));
        if (c1 > 0.23) {
          float cn = c1 * 0.65 + vnoise(wp * 0.21 - vec2(atime * 0.02, 0.0)) * 0.35;
          col *= 1.0 - atmo.x * smoothstep(0.5, 0.68, cn);
        }
      }
      if (atmo.y > 0.0) {
        float sh = sin(wp.x * 0.42 + wp.y * 0.26 + atime * 0.1) * 0.5 + 0.5;
        if (sh > 0.82) col += vec3(1.0, 0.9, 0.66) * atmo.y * smoothstep(0.82, 0.98, sh) * (0.6 + 0.4 * vnoise(wp * 0.3));
      }
      if (atmo.z > 0.0) {
        float f1 = vnoise(wp * 0.06 - vec2(atime * 0.04, atime * 0.01));
        if (f1 > 0.171) {
          float fg = f1 * 0.7 + vnoise(wp * 0.17 + vec2(atime * 0.03, 0.0)) * 0.3;
          col = mix(col, atmoColor, atmo.z * smoothstep(0.42, 0.74, fg));
        }
        // empty dark ground in the war layer is never flat black: drifting fog bands, a far glow and faint floor marks
        float dl = dot(col, vec3(0.3, 0.59, 0.11));
        if (isChar < 0.5 && dl < 0.02) {
          vec2 gq = vec2(wp.x + 2.0 * wp.y, wp.x - 2.0 * wp.y) * 0.11;
          vec2 gf = abs(fract(gq) - 0.5);
          float mark = step(0.47, max(gf.x, gf.y)) * step(0.5, fract((gq.x + gq.y) * 2.0));
          float gl = vnoise(wp * 0.018 + 3.0);
          col += atmoColor * (1.0 - dl * 50.0) * (smoothstep(0.45, 0.8, vnoise(vec2(wp.x * 0.035 + atime * 0.02, wp.y * 0.22))) * 0.25 + gl * gl * 0.2 + mark * 0.12);
        }
      }
    }
    if (cloud > 0.0) { // slow cloud shadows drifting over the market
      float cl1 = vnoise(wp * 0.045 + vec2(atime * 0.05, atime * 0.02));
      if (cl1 > 0.2) {
        float cl = cl1 * 0.6 + vnoise(wp * 0.11 - vec2(atime * 0.03, 0.0)) * 0.4;
        col *= 1.0 - cloud * smoothstep(0.52, 0.72, cl);
      }
    }
    if (shaft.x > 0.0) {
      if (shaft.w < 0.5) { // sun shafts: long soft bars lying along the sun's direction
        vec2 sd = shaft.yz;
        float across = dot(wp, vec2(-sd.y, sd.x)); float along = dot(wp, sd);
        float s1 = vnoise(vec2(across * 0.35 + atime * 0.04, along * 0.03));
        if (s1 > 0.62) {
          float bar = smoothstep(0.62, 0.9, s1) * (0.5 + 0.5 * vnoise(vec2(across * 0.9, along * 0.08 - atime * 0.1)));
          col += vec3(1.0, 0.88, 0.62) * bar * shaft.x * (0.35 + 0.65 * vUv.y);
        }
      } else { // searchlights sweeping from above, and drifting neon haze
        float asp = shaftSw.z;
        for (int i = 0; i < 2; i++) {
          float fi = float(i);
          vec2 dv2 = (vUv - vec2(-0.2 + fi * 1.4, 1.25)) * vec2(asp, 1.0);
          vec2 sd = i == 0 ? shaftDir.xy : shaftDir.zw;
          float along = dot(dv2, sd);
          if (along > 0.0 && abs(dv2.x * sd.y - dv2.y * sd.x) < along * 0.101) {
            float r2 = dot(dv2, dv2);
            if (r2 < 2.89) {
              float an = atan(dv2.x, -dv2.y);
              float sw = i == 0 ? shaftSw.x : shaftSw.y;
              float beam = 1.0 - smoothstep(0.0, 0.1, abs(an - sw));
              if (beam > 0.0) col += vec3(0.5, 0.8, 1.0) * beam * shaft.x * (0.07 + 0.5 * dot(col, vec3(0.3, 0.59, 0.11))) * (1.0 - smoothstep(0.2, 1.7, sqrt(r2)));
            }
          }
        }
        float nz = vnoise(wp * 0.05 + vec2(atime * 0.02, 0.0));
        if (nz > 0.55) {
          float nh = smoothstep(0.55, 0.9, nz);
          col += mix(vec3(1.0, 0.15, 0.5), vec3(0.1, 0.8, 1.0), vnoise(wp * 0.03 + 7.0)) * nh * shaft.x * 0.22;
        }
      }
    }
  }
  col = min(col, vec3(1.0));
  col = pow(col, vec3(1.0 / 2.2));
  col *= tint * todTint;
  float l = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(l), col, sat);
  col = (col - 0.5) * contrast + 0.5 + lift;
  if (isChar < 0.5) { // the world sits a step quieter than the frames standing in it
    float l2 = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(vec3(l2), col, bgK.x); col = (col - 0.5) * bgK.y + 0.5;
  }
  float b = bayer(gl_FragCoord.xy + pixOff);
  col = floor(clamp(col, 0.0, 1.0) * levels + 0.5 + b * ditherAmt) / levels;
  gl_FragColor = vec4(col, isChar);
}`;

const FINAL_FRAG = /* glsl */`
uniform sampler2D tComp; uniform sampler2D tBloom; uniform sampler2D tCompB; uniform vec4 wipe; uniform vec4 wipeFx;
uniform vec2 screenTexels; uniform vec2 compSize; uniform vec2 frac;
uniform float bloom; uniform float vignette; uniform float time;
uniform float glitch; uniform float flash; uniform float hurt; uniform vec3 hurtColor; uniform float fade;
uniform float scan; uniform float grain; uniform float aber;
uniform vec4 shocks[4]; uniform vec4 hazes[4]; uniform float hasDistort; uniform float aspect; uniform float dof; uniform float paper;
uniform vec3 gShadow; uniform vec3 gHigh; uniform float gAmt; uniform float gContrast; uniform float flashK;
uniform float pxScale; uniform float rowsK; uniform float scanRows; uniform vec3 inspect;
varying vec2 vUv;
float hash(float n){ return fract(sin(n) * 43758.5453); }
void main(){
  vec2 sp = vUv;
  if (inspect.z > 1.0) sp = (sp - inspect.xy) / inspect.z + inspect.xy; // inspection zoom: whole art pixels, just bigger
  float tear = 0.0;
  if (glitch > 0.0) {
    float band = floor(sp.y * 26.0 + time * 9.0);
    float r = hash(band + floor(time * 14.0) * 7.13);
    tear = (r > 1.0 - glitch * 0.55) ? (hash(band * 3.7 + time) - 0.5) * 0.16 * glitch : 0.0;
    sp.x += tear;
  }
  if (hasDistort > 0.5) {
    for (int i = 0; i < 4; i++) { // shockwave rings and heat haze bend the picture
      vec4 sk = shocks[i];
      if (sk.w > 0.0) { vec2 dv = (vUv - sk.xy) * vec2(aspect, 1.0); float dd = length(dv); float rg = 1.0 - smoothstep(0.0, 0.045, abs(dd - sk.z)); sp += (dv / max(dd, 0.001)) * rg * sk.w * vec2(1.0 / aspect, 1.0); }
      vec4 hz = hazes[i];
      if (hz.w > 0.0) { vec2 dv = (vUv - hz.xy) * vec2(aspect, 1.0); float hf = 1.0 - smoothstep(0.0, hz.z, length(dv)); sp.x += sin(vUv.y * 140.0 + time * 11.0) * hf * hz.w; sp.y += cos(vUv.x * 90.0 + time * 7.0) * hf * hz.w * 0.4; }
    }
  }
  vec2 uv = (sp * screenTexels + 1.0 + frac) / compSize;
  { // sharp scaling: every art pixel keeps hard edges at any scale, with one screen pixel of blend on the seam
    vec2 tp = uv * compSize; vec2 seam = floor(tp + 0.5);
    uv = (seam + clamp((tp - seam) * pxScale * inspect.z, -0.5, 0.5)) / compSize;
  }
  vec4 c4 = texture2D(tComp, uv);
  vec3 col = c4.rgb; float mk = c4.a; // mk: 1 on frames, which stay crisp under every soft effect
  if (glitch > 0.0 || aber > 0.0) {
    float sh = glitch * 0.006 + abs(tear) * 0.4 + aber * (0.4 + length(vUv - 0.5) * 2.0);
    float fk = 1.0 - mk * (1.0 - min(1.0, glitch * 2.0)); // colour fringing leaves frames alone unless the picture is actually glitching
    if (fk > 0.0) {
      col.r = mix(col.r, texture2D(tComp, uv + vec2(sh, 0.0)).r, fk);
      col.b = mix(col.b, texture2D(tComp, uv - vec2(sh, 0.0)).b, fk);
    }
    if (glitch > 0.0) {
      float n = hash(floor(sp.y * 180.0) + floor(sp.x * 320.0) * 1.7 + time * 60.0);
      col = mix(col, vec3(n), glitch * 0.09);
    }
  }
  float permCov = 0.0;
  if (wipe.z > 0.0 && wipeFx.x < -0.5) {
    /* artistic eclipse dissolve: a diagonal shadow-band sweeps across the model on whole art pixels using 8x8 Bayer dithering and a rose-gold Chorus seam */
    vec2 ap = floor(uv * compSize);
    ivec2 bq = ivec2(mod(ap, 4.0));
    const int bm[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
    float bv = float(bm[bq.x + bq.y * 4]);
    vec2 bq2 = floor(mod(floor(ap * 0.25), 2.0));
    float b2 = bq2.x < 0.5 ? (bq2.y < 0.5 ? 0.0 : 3.0) : (bq2.y < 0.5 ? 2.0 : 1.0);
    float bth = (bv * 4.0 + b2 + 0.5) / 64.0;
    float row = floor(ap.y * 0.5);
    float jtr = (hash(row + floor(time * 8.0) * 13.7) - 0.5) * 0.042 * wipeFx.y;
    vec2 buv = uv + vec2(jtr * 0.12, 0.0);
    vec4 b4 = texture2D(tCompB, buv);
    if (wipeFx.z > 0.5) {
      float diag = vUv.x * 0.72 + (1.0 - vUv.y) * 0.28 + jtr * 0.5;
      float cov = clamp((wipe.z - 0.20 - diag) / 0.16, 0.0, 1.0);
      if (cov > 0.0) {
        float edgeK = cov * (1.0 - cov) * 4.0;
        float seamSpark = step(abs(cov - bth), 0.055) * edgeK * wipeFx.y;
        vec3 ghost = texture2D(tCompB, buv + vec2(2.0 / compSize.x, 0.0)).rgb;
        if (cov > bth) {
          col = b4.rgb + ghost * vec3(0.40, 0.12, 0.36) * edgeK * wipeFx.y + vec3(0.55, 0.26, 0.48) * seamSpark;
          mk = b4.a;
          permCov = 1.0;
        } else {
          col = mix(col, col * vec3(0.90, 0.80, 0.98) + ghost * vec3(0.30, 0.08, 0.26), edgeK * 0.65) + vec3(0.50, 0.36, 0.24) * seamSpark;
        }
      }
    } else {
      float ax = (vUv.x - wipe.x) * wipe.w * 0.84 + (vUv.y - wipe.y) * 0.54 + jtr;
      float cov = clamp((wipe.z - abs(ax)) / 0.135, 0.0, 1.0);
      float sil = max(mk, b4.a);
      if (sil > 0.5 && cov > 0.0) {
        float edgeK = cov * (1.0 - cov) * 4.0;
        float seamSpark = step(abs(cov - bth), 0.055) * edgeK * wipeFx.y;
        vec3 ghost = texture2D(tCompB, buv + vec2(2.0 / compSize.x, 0.0)).rgb;
        if (cov > bth) col = b4.rgb + ghost * vec3(0.40, 0.12, 0.36) * edgeK * wipeFx.y + vec3(0.55, 0.26, 0.48) * seamSpark;
        else col = mix(col, col * vec3(0.90, 0.80, 0.98) + ghost * vec3(0.30, 0.08, 0.26), edgeK * 0.65) + vec3(0.50, 0.36, 0.24) * seamSpark;
      }
    }
  } else if (wipe.z > 0.0 && wipeFx.x > 0.0) {
    // staged reveal: the picture is cut into tiles that turn over one at a time as the edge reaches them,
    // colour drains out of the tiles still waiting, and a few slip early (wipeFx: tiles, stray, drain, calm)
    vec2 g = vec2(wipeFx.x * wipe.w, wipeFx.x);
    vec2 cell = floor(vUv * g), cf = fract(vUv * g) - 0.5;
    vec2 cc = ((cell + 0.5) / g - wipe.xy) * vec2(wipe.w, 1.0);
    float cr = hash(cell.x * 12.9898 + cell.y * 78.233);
    float k = clamp((wipe.z - length(cc) - cr * 0.12) / 0.11, 0.0, 1.0);
    float stray = step(1.0 - wipeFx.y * 0.05, hash(cell.x * 3.1 + cell.y * 17.7 + floor(time * 9.0) * 5.3));
    float sq = abs(cos(k * 3.14159));
    vec2 uv2 = uv; uv2.y += cf.y * (1.0 / max(sq, 0.06) - 1.0) / g.y * (screenTexels.y / compSize.y);
    if (abs(cf.y) > 0.5 * sq) col = vec3(0.04, 0.05, 0.06);
    else if (k > 0.5 || (stray > 0.5 && k <= 0.0)) col = texture2D(tCompB, uv2).rgb;
    else if (k > 0.0) col = texture2D(tComp, uv2).rgb;
    if (k > 0.0 && k < 1.0 && wipeFx.w < 0.5) col += vec3(0.5, 0.9, 0.8) * (1.0 - sq) * 0.35;
    if (k <= 0.0 && stray < 0.5) {
      float ahead = 1.0 - smoothstep(0.0, 0.42, length(cc) - wipe.z);
      float gcol = dot(col, vec3(0.3, 0.59, 0.11));
      col = mix(col, vec3(gcol) * vec3(0.95, 1.0, 0.98), max(wipeFx.z, ahead * 0.85));
    }
  } else if (wipe.z > 0.0) {
    vec2 dv = (vUv - wipe.xy) * vec2(wipe.w, 1.0);
    float dd = length(dv), an = atan(dv.y, dv.x);
    float edge = wipe.z * (1.0 + 0.07 * sin(an * 7.0 + time * 5.0) + 0.09 * (hash(floor(an * 16.0) + floor(time * 14.0) * 3.1) - 0.5));
    if (dd < edge) col = texture2D(tCompB, uv).rgb;
    float band = abs(dd - edge);
    if (band < 0.012) col = mix(vec3(0.75, 1.0, 0.9), vec3(1.0, 0.3, 0.2), step(0.5, hash(floor(an * 40.0) + floor(time * 20.0))));
    else if (band < 0.04 && dd > edge) col = mix(col, col.gbr, 0.6);
  }
  if (dof > 0.0) { // tilt-shift: the far and near edges of the diorama go a little soft
    float bz = smoothstep(0.3, 0.5, abs(vUv.y - 0.5)) * dof * (1.0 - mk);
    if (bz > 0.01) {
      vec2 p1 = 1.2 * rowsK / compSize;
      vec3 a = texture2D(tComp, uv + vec2(p1.x, 0.0)).rgb + texture2D(tComp, uv - vec2(p1.x, 0.0)).rgb + texture2D(tComp, uv + vec2(0.0, p1.y)).rgb + texture2D(tComp, uv - vec2(0.0, p1.y)).rgb;
      col = mix(col, a * 0.25, bz);
    }
  }
  if (bloom > 0.0 && permCov < 1.0) {
    vec3 bl = texture2D(tBloom, uv).rgb;
    col += min(sqrt(bl) * bloom, vec3(0.62)) * (1.0 - mk * 0.55) * (1.0 - permCov);
  }
  if (gAmt > 0.0) { // split-tone grade
    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(col, col * mix(gShadow, gHigh, smoothstep(0.1, 0.8, lum)), gAmt);
    col = (col - 0.5) * gContrast + 0.5;
  }
  if (paper > 0.0) { // paper tooth: a still, slightly blotchy grain
    vec2 pp = floor(vUv * screenTexels);
    float pn = hash(pp.x * 0.37 + pp.y * 91.3) * 0.6 + hash(floor(pp.x / 3.0) * 1.7 + floor(pp.y / 3.0) * 57.1) * 0.4;
    col *= 1.0 - paper * (pn - 0.5) * (1.0 - mk * 0.7);
    float pe = smoothstep(0.62, 1.05, length((vUv - 0.5) * vec2(1.0, 1.14)) * 1.5); // watercolour running out toward the edge of the page
    col = mix(col, vec3(1.0, 0.955, 0.87) * (0.94 + 0.12 * pn), pe * 0.12 * min(1.0, paper * 14.0));
  }
  if (grain > 0.0) {
    col += (hash(floor(vUv.x * screenTexels.x) * 1.13 + floor(vUv.y * screenTexels.y) * 71.7 + floor(time * 24.0) * 3.1) - 0.5) * grain * (1.0 - mk * 0.6);
  }
  if (scan > 0.0) {
    col *= 1.0 - scan * 0.5 * step(0.5, fract(sp.y * scanRows));
  }
  vec2 v = vUv - 0.5;
  if (vignette > 0.0) {
    float vg = smoothstep(0.35, 0.95, length(v * vec2(1.0, 1.15)));
    col *= 1.0 - vg * vignette;
  }
  if (hurt > 0.0) col = mix(col, hurtColor, hurt * smoothstep(0.32, 0.85, length(v)));
  if (flash > 0.0) col = mix(col, vec3(1.0), flash * flashK);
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
    // zoom multiplies the view height: pull() widens it for a while (big moves, bosses), zoomBase is the resting value; lift raises the look-at point (decks, bridges)
    this.zoom = 1; this.zoomBase = 1; this.zoomTo = 1; this.zoomHold = 0; this.lift = 0; this._lift = 0;
    this.targetRows = 720; // internal resolution (rows of art pixels)
    this.inspect = 1; this.inspectAt = new THREE.Vector2(0.5, 0.5); // hangar inspection zoom (1, 2 or 4) and its centre in screen uv
    this._snapSeen = new WeakMap(); this._snapped = []; this._suns = new WeakMap();
    this._shSeen = new WeakMap(); this._sweepDone = new WeakSet(); this._frameN = 0;
    this.camDist = 160;
    this.depthRange = 399;
    this.frac = new THREE.Vector2();
    this.right = new THREE.Vector3();
    this.up = new THREE.Vector3();
    this.fwd = new THREE.Vector3();

    this.fx = { glitch: 0, flash: 0, flashRaw: false, hurt: 0, fade: 1, time: 0 };

    const mk = (type, filter, depth) => {
      const rt = new THREE.WebGLRenderTarget(4, 4, { type, minFilter: filter, magFilter: filter, depthBuffer: depth, stencilBuffer: false });
      rt.texture.generateMipmaps = false;
      return rt;
    };
    this.rtColor = new THREE.WebGLRenderTarget(4, 4, { count: 2, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, stencilBuffer: false });
    this.rtColor.textures[1].type = THREE.UnsignedByteType;
    for (const t of this.rtColor.textures) t.generateMipmaps = false; // [0] colour (+ frame mask in alpha), [1] view-space normal
    this.rtColor.depthTexture = new THREE.DepthTexture(4, 4);
    this.rtColor.depthTexture.type = THREE.UnsignedIntType;
    this.rtNormal = mk(THREE.UnsignedByteType, THREE.NearestFilter, false);
    this.rtComp = mk(THREE.UnsignedByteType, THREE.LinearFilter, false); // linear so the sharp-scaling filter can blend exactly one screen pixel on each seam
    this.rtCompB = mk(THREE.UnsignedByteType, THREE.LinearFilter, false);
    this.rtB1 = mk(THREE.HalfFloatType, THREE.LinearFilter, false);
    this.rtB2 = mk(THREE.HalfFloatType, THREE.LinearFilter, false);
    this.rtGrab = mk(THREE.UnsignedByteType, THREE.LinearFilter, false);
    this.rtGrab.setSize(480, 270);
    /** @type {Uint8Array | null} */
    this._grabRaw = null;
    this._grabWarmed = false;
    this.colorLinear = this.rtColor.texture;

    this.normalMat = new THREE.MeshNormalMaterial();
    const sm = (frag, uniforms) => { const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false }); m.onBeforeCompile = () => {}; return m; };
    this.brightMat = sm(BRIGHT_FRAG, { tColor: { value: null }, texel: { value: new THREE.Vector2() }, thresh: { value: 1.05 } });
    this.blurMat = sm(BLUR_FRAG, { tColor: { value: null }, dir: { value: new THREE.Vector2() } });
    this.composeMat = sm(COMPOSE_FRAG, {
      tColor: { value: null }, tDepth: { value: null }, tNormal: { value: null },
      texel: { value: new THREE.Vector2() }, depthRange: { value: this.depthRange },
      outlineColor: { value: new THREE.Color(0.12, 0.1, 0.16) }, outlineMix: { value: 0.9 }, creaseAmt: { value: 0.4 },
      tint: { value: new THREE.Color(1, 1, 1) }, lift: { value: new THREE.Color(0, 0, 0) },
      sat: { value: 1 }, contrast: { value: 1 }, levels: { value: 40 }, ditherAmt: { value: 0.45 },
      sticker: { value: 0 }, stickerColor: { value: new THREE.Color(1.0, 0.94, 0.84) },
      atmo: { value: new THREE.Vector3() }, atmoColor: { value: new THREE.Color(0x3a5a50) }, camOff: { value: new THREE.Vector2() }, atime: { value: 0 }, ppuV: { value: 20 },
      outlineSoft: { value: 1 }, cloud: { value: 0 }, shaft: { value: new THREE.Vector4(0, 1, 0, 0) }, shaftSw: { value: new THREE.Vector3(0.45, -0.45, 1.78) }, shaftDir: { value: new THREE.Vector4(Math.sin(0.45), -Math.cos(0.45), Math.sin(-0.45), -Math.cos(-0.45)) }, todTint: { value: new THREE.Color(1, 1, 1) },
      pixOff: { value: new THREE.Vector2() }, outlineHue: { value: new THREE.Color(0.42, 0.2, 0.3) }, innerAmt: { value: 0.6 }, bgK: { value: new THREE.Vector2(0.92, 0.95) }, creaseK: { value: 1 },
    });
    this.finalMat = sm(FINAL_FRAG, {
      tComp: { value: null }, tBloom: { value: null }, tCompB: { value: null }, wipe: { value: new THREE.Vector4(0, 0, 0, 1) }, wipeFx: { value: new THREE.Vector4(0, 0, 0, 0) },
      screenTexels: { value: new THREE.Vector2() }, compSize: { value: new THREE.Vector2() }, frac: { value: new THREE.Vector2() },
      bloom: { value: 0.85 }, vignette: { value: 0.35 }, time: { value: 0 },
      glitch: { value: 0 }, flash: { value: 0 }, hurt: { value: 0 }, hurtColor: { value: new THREE.Color(0.7, 0.05, 0.05) },
      fade: { value: 1 }, scan: { value: 0 }, grain: { value: 0 }, aber: { value: 0 },
      shocks: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, hazes: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, hasDistort: { value: 0 }, aspect: { value: 1.78 },
      dof: { value: 0 }, paper: { value: 0 }, gShadow: { value: new THREE.Color(1, 1, 1) }, gHigh: { value: new THREE.Color(1, 1, 1) }, gAmt: { value: 0 }, gContrast: { value: 1 }, flashK: { value: 1 },
      pxScale: { value: 1 }, rowsK: { value: 1 }, scanRows: { value: 225 }, inspect: { value: new THREE.Vector3(0.5, 0.5, 1) },
    });
    // ---- lighting, grading and distortion state (see the methods at the end of the class)
    this.lights = new LightRig();
    // ramp: stepped hue-shifted shading; dither: ordered dither in it; inner: lines between a frame's parts; snap: slow frames sit on the pixel grid; bg: quieter world
    this.fxFlags = { bloom: true, dof: true, shafts: true, grade: true, distort: true, clouds: true, lights: true, ramp: true, dither: true, inner: true, snap: true, bg: true, mrt: true, shadowDither: true, crease: true };
    this.reduce = { flash: false, shake: false, distortion: false };
    this._quality = 'high'; this._shocks = []; this._hazes = []; this._grade = null; this._gradeAuto = 'market';
    this._tod = null; this._todWar = false; this._todFresh = 0; this._plx = []; this.parallax = { x: 0, z: 0 };
    this._v = new THREE.Vector3();
    this.fsScene = new THREE.Scene();
    this.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const fsGeo = new THREE.BufferGeometry();
    fsGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    fsGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.fsQuad = new THREE.Mesh(fsGeo, this.finalMat);
    this.fsQuad.frustumCulled = false;
    this.fsQuad.matrixAutoUpdate = false;
    this.fsScene.add(this.fsQuad);

    this.W = 0; this.H = 0; this.scale = 1; this.iw = 0; this.ih = 0; this.rowsK = 1; this.bloomTexel = new THREE.Vector2(); // all set by resize() just below
    this.noFringe = false; // the comfort setting (ui/hudx.js applies it)
    this.resize();
    const dropRect = () => { this._rect = null; };
    window.addEventListener('resize', () => { this._rect = null; this.resize(); });
    window.addEventListener('scroll', dropRect, { passive: true });
    document.addEventListener('fullscreenchange', dropRect);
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
    // the art is drawn at exactly `targetRows` rows whenever the window allows; a whole-number scale is used when one is close
    { let sc = H / this.targetRows; const ri = Math.round(sc); if (ri >= 1 && Math.abs(sc - ri) < 0.13) sc = ri; this.scale = Math.max(1, sc); }
    this.iw = Math.ceil(W / this.scale);
    this.ih = Math.ceil(H / this.scale);
    this.renderer.setSize(W, H, false);
    const w = this.iw + 2, h = this.ih + 2;
    this.rtColor.setSize(w, h);
    if (!this.fxFlags.mrt) this.rtNormal.setSize(w, h);
    this.rtComp.setSize(w, h);
    if (this._hasUsedAlt) this.rtCompB.setSize(w, h);
    const bw = Math.max(2, w >> 1), bh = Math.max(2, h >> 1);
    this.rtB1.setSize(bw, bh);
    this.rtB2.setSize(bw, bh);
    this.composeMat.uniforms.texel.value.set(1 / w, 1 / h);
    this.brightMat.uniforms.texel.value.set(1 / w, 1 / h);
    this.finalMat.uniforms.compSize.value.set(w, h);
    this.finalMat.uniforms.screenTexels.value.set(W / this.scale, H / this.scale);
    this.finalMat.uniforms.aspect.value = W / H;
    this.finalMat.uniforms.pxScale.value = this.scale;
    this.rowsK = Math.max(1, this.ih / 450); // how much finer than the original 450-row art: blur radii scale by this so effects keep their size on screen
    this.finalMat.uniforms.rowsK.value = this.rowsK;
    this.finalMat.uniforms.scanRows.value = Math.min(this.ih * 0.5, 240);
    this.bloomTexel = new THREE.Vector2(1 / bw, 1 / bh);
  }

  setQuality(rows) { this.targetRows = rows; this.resize(); }

  get ppu() { return this.ih / (this.viewHeight * this.zoom); }
  // Widen the view to `amount` (1.25 = a quarter more world on screen) for `secs` seconds, then ease back.
  pull(amount = 1.2, secs = 1.5) { this.zoomTo = Math.max(this.zoomHold > 0 ? this.zoomTo : 0, amount); this.zoomHold = Math.max(this.zoomHold, secs); }
  resetView() { this.zoom = this.zoomBase = this.zoomTo = 1; this.zoomHold = 0; this.lift = this._lift = 0; }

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
    if (look.stickerColor !== undefined) u.stickerColor.value.set(look.stickerColor); else u.stickerColor.value.setRGB(1.0, 0.94, 0.84);
    u.atmo.value.set(...(look.atmo ?? [0, 0, 0]));
    u.atmoColor.value.set(look.atmoColor ?? 0x3a5a50);
    this._look = look;
    this.finalMat.uniforms.bloom.value = look.bloom ?? 0.85;
    this.finalMat.uniforms.vignette.value = look.vignette ?? 0.35;
    this.finalMat.uniforms.scan.value = this.noFringe ? 0 : (look.scan ?? 0); // noFringe: the comfort setting that turns scanlines and colour fringing off
    this.finalMat.uniforms.grain.value = look.grain ?? 0;
    this.finalMat.uniforms.aber.value = look.aber ?? 0;
    this.finalMat.uniforms.hurtColor.value.set(look.hurt ?? 0xb30d0d);
    this._gradeAuto = look.grade || ((look.scan ?? 0) > 0 || (look.aber ?? 0) > 0 ? 'war' : 'market');
    { // per-layer ramp hue shift and outline hue: plum shadows and warm brown lines in the market, cold steel in the war layer
      const war = this._gradeAuto === 'war';
      SHADE.cool.value.setRGB(.../** @type {[number, number, number]} */ (look.rampCool ?? (war ? [0.8, 0.9, 1.08] : [0.84, 0.76, 0.98])));
      SHADE.warm.value.setRGB(.../** @type {[number, number, number]} */ (look.rampWarm ?? (war ? [1.03, 1.03, 0.98] : [1.08, 1.02, 0.9])));
      u.outlineHue.value.set(look.outlineHue ?? (war ? 0x10182a : 0x6a3040));
      this._bgK = look.bgK ?? (war ? [0.9, 0.96] : [0.92, 0.95]);
    }
  }

  _updateCamera() {
    const cam = this.camera;
    const ppu = this.ppu;
    const hw = (this.iw + 2) / 2 / ppu, hh = (this.ih + 2) / 2 / ppu;
    cam.left = -hw; cam.right = hw; cam.top = hh; cam.bottom = -hh;
    cam.near = 1; cam.far = 1 + this.depthRange;
    const look = (this._camLook || (this._camLook = new THREE.Vector3())).copy(this.target); look.y += this._lift;
    cam.position.copy(look).addScaledVector(this.viewDir, this.camDist);
    cam.lookAt(look);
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
    const r = this.renderer, prev = r.autoClear;
    r.autoClear = false;
    this.fsQuad.material = mat;
    r.setRenderTarget(target);
    r.render(this.fsScene, this.fsCam);
    r.autoClear = prev;
  }

  // Run the scene through colour, normal, (bloom) and composite passes into `comp`.
  _scenePasses(scene, comp, bloom, shSlot = 0, dual = false) {
    const r = this.renderer, cam = this.camera;
    /** @type {any} */ (THREE.Skeleton)._hpRenderId = (this._skelPassId = (this._skelPassId || 0) + 1);
    try {
      // shadows refresh every 3rd frame per scene (20 Hz), or every 4th frame per scene while two scenes are actively composited
      const firstSh = !this._shSeen.has(scene);
      const shTurn = dual ? (this._frameN & 3) === (shSlot ? 2 : 0) : (this._frameN % 3) === shSlot;
      if (firstSh || (!scene.userData.shadowStatic && (shTurn || this.fxFlags.shadowEvery))) {
        r.shadowMap.needsUpdate = true;
        this._shSeen.set(scene, this._frameN);
      }
      const cu = this.composeMat.uniforms;
      cu.camOff.value.set(cam.position.dot(this.right), cam.position.dot(this.up));
      { // anchor every dither pattern to the world: it scrolls with the ground instead of crawling over it.
        // Worked out before the scene is drawn, because the materials' own ramp and shadow dither read it too.
        const ox = Math.round(cu.camOff.value.x * this.ppu), oy = Math.round(cu.camOff.value.y * this.ppu);
        cu.pixOff.value.set(((ox % 4) + 4) % 4, ((oy % 4) + 4) % 4); SHADE.off.value.copy(cu.pixOff.value);
        const rad = this.fxFlags.shadowDither && this._quality !== 'low' ? 16 + cu.pixOff.value.x + cu.pixOff.value.y * 4 : 1;
        let suns = this._suns.get(scene); if (!suns || suns.n !== scene.children.length) { suns = scene.children.filter((o) => o.isDirectionalLight && o.castShadow); suns.n = scene.children.length; this._suns.set(scene, suns); }
        for (let i = 0; i < suns.length; i++) suns[i].shadow.radius = rad;
      }
      cam.layers.set(0); cam.layers.enable(1);
      r.setRenderTarget(this.rtColor);
      r.render(scene, cam);

      if (!this.fxFlags.mrt) { // the old second pass, kept for comparison
        if (this.rtNormal.width !== this.rtColor.width || this.rtNormal.height !== this.rtColor.height || !this.rtNormal.depthBuffer) {
          this.rtNormal.dispose();
          this.rtNormal = new THREE.WebGLRenderTarget(this.rtColor.width, this.rtColor.height, { type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, stencilBuffer: false });
          this.rtNormal.texture.generateMipmaps = false;
        }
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
      }

      if (bloom && this.fxFlags.bloom && (this._look && this._look.bloom !== undefined ? this._look.bloom : 0.85) > 0) {
        this.brightMat.uniforms.tColor.value = this.rtColor.texture;
        this._pass(this.brightMat, this.rtB1);
        const bu = this.blurMat.uniforms;
        for (let i = 0, n = this._quality === 'low' ? 1 : 2; i < n; i++) {
          const s = (i === 0 ? 1.15 : 2.9) * this.rowsK;
          bu.tColor.value = this.rtB1.texture; bu.dir.value.set(this.bloomTexel.x * s, 0);
          this._pass(this.blurMat, this.rtB2);
          bu.tColor.value = this.rtB2.texture; bu.dir.value.set(0, this.bloomTexel.y * s);
          this._pass(this.blurMat, this.rtB1);
        }
      }
      cu.tColor.value = this.rtColor.texture;
      cu.tDepth.value = this.rtColor.depthTexture;
      cu.tNormal.value = this.fxFlags.mrt ? this.rtColor.textures[1] : this.rtNormal.texture;
      cu.depthRange.value = this.depthRange;
      cu.atime.value = this.fx.time;
      cu.ppuV.value = this.ppu;
      this._pass(this.composeMat, comp);
    } finally {
      /** @type {any} */ (THREE.Skeleton)._hpRenderId = 0;
    }
  }

  // alt = { scene, look, cx, cy, r, aspect }: a second scene revealed inside a spreading circle.
  /** @param {any} [alt] */
  render(scene, dt = 0.016, alt = null) {
    this._frameN = (this._frameN || 0) + 1;
    this.fx.time += dt;
    FX_TIME.value = this.fx.time;
    this._sweep(scene);
    if (alt && alt.r > 0 && alt.scene) this._sweep(alt.scene);
    { // camera zoom and lift ease toward their targets
      if (this.zoomHold > 0) this.zoomHold -= dt;
      const zt = this.zoomHold > 0 ? Math.max(this.zoomTo, this.zoomBase) : this.zoomBase, k = Math.min(1, dt * (zt > this.zoom ? 3.2 : 1.6));
      this.zoom += (zt - this.zoom) * k; this._lift += (this.lift - this._lift) * Math.min(1, dt * 5);
    }
    this._updateCamera();
    this._preFrame(scene, dt);
    const hasAlt = !!(alt && alt.r > 0);
    const isTileWipe = !!(hasAlt && (alt.tiles || 0) > 0);
    const needAlt = hasAlt && (!isTileWipe || alt.r > 0.002 || (alt.stray || 0) > 0 || !this._shSeen.has(alt.scene));
    const needMain = !isTileWipe || alt.r < 2.45;
    const dual = needAlt && needMain;
    if (needMain) this._snapModels(scene, dt);
    if (needAlt) this._snapModels(alt.scene, dt);
    const fu = this.finalMat.uniforms;
    if (hasAlt) {
      this._hasUsedAlt = true;
      if (this.rtCompB.width !== this.rtComp.width || this.rtCompB.height !== this.rtComp.height) {
        this.rtCompB.setSize(this.rtComp.width, this.rtComp.height);
      }
      if (needAlt) {
        const keep = this._look;
        this.applyLook(alt.look);
        this._scenePasses(alt.scene, this.rtCompB, false, 1, dual);
        if (keep) this.applyLook(keep);
      }
      fu.wipe.value.set(alt.cx, alt.cy, alt.r, alt.aspect);
      fu.wipeFx.value.set(alt.tiles || 0, alt.stray || 0, alt.drain || 0, alt.calm || 0);
    } else fu.wipe.value.set(0, 0, 0, 1);
    if (needMain) this._scenePasses(scene, this.rtComp, true, 0, dual);

    fu.tComp.value = this.rtComp.texture;
    fu.tCompB.value = this.rtCompB.texture;
    fu.tBloom.value = this.rtB1.texture;
    fu.frac.value.copy(this.frac);
    fu.time.value = this.fx.time;
    fu.glitch.value = Math.min(0.42, this.fx.glitch) * (this.reduce.distortion ? 0.3 : 1);
    fu.aber.value = (this._look && this._look.aber ? this._look.aber : 0) * (this.reduce.distortion || this.noFringe ? 0 : 1);
    { const f = this.fx.flash; if (!(f > 0)) this.fx.flashRaw = false; fu.flash.value = f > 0.3 && !this.fx.flashRaw ? 0.3 + (f - 0.3) * 0.3 : f; } /* a combat flash above 0.3 is compressed (1 -> 0.51) so a hit never whites the screen out; a scripted story beat sets fx.flashRaw with its flash and is shown in full until it has faded */
    fu.bloom.value = this.fxFlags.bloom ? (this._look && this._look.bloom !== undefined ? this._look.bloom : 0.85) : 0;
    fu.hurt.value = this.fx.hurt * (this._look && this._look.hurtK !== undefined ? this._look.hurtK : 1);
    fu.fade.value = this.fx.fade;
    fu.inspect.value.set(this.inspectAt.x, this.inspectAt.y, this.inspect);
    this._pass(this.finalMat, null);
    for (let i = 0; i < this._snapped.length; i += 4) this._snapped[i].position.set(this._snapped[i + 1], this._snapped[i + 2], this._snapped[i + 3]);
    this._snapped.length = 0;
  }

  // Flat see-through decals (rings, discs, lane markers) are double-sided, and three draws every double-sided
  // transparent mesh twice, recompiling its program key both times. A flat shape has no back to sort, so one pass is exact.
  // Only newly added top-level objects (or dynamic containers whose child count changed) are walked, avoiding whole-scene traversals.
  _sweep(scene) {
    const done = this._sweepDone, kids = scene.children;
    for (let i = 0; i < kids.length; i++) {
      const top = kids[i];
      if (top.isLight) continue;
      const dyn = !!(top.userData && top.userData.dyn);
      const kc = top.children ? top.children.length : 0;
      if (done.has(top) && (!dyn || top.userData._swKc === kc)) continue;
      done.add(top);
      if (dyn) top.userData._swKc = kc;
      top.traverse((o) => {
        const m = o.material;
        if (!o.isMesh || !m || m.forceSinglePass || !m.transparent || m.side !== THREE.DoubleSide || m.userData.hpTwoPass) return;
        if (m.blending === THREE.AdditiveBlending) { m.forceSinglePass = true; return; }
        const g = o.geometry; let flat = g.userData.hpFlat;
        if (flat === undefined) { if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox, x = b.max.x - b.min.x, y = b.max.y - b.min.y, z = b.max.z - b.min.z; flat = g.userData.hpFlat = Math.min(x, y, z) <= Math.max(x, y, z) * 0.002; }
        if (flat) m.forceSinglePass = true; else m.userData.hpTwoPass = true;
      });
    }
  }

  // Behind the loading screen (core/warm.js): draw `scene` into the colour target and the shadow map without putting anything
  // on screen. layer >= 0 draws only the objects on that layer; post also runs the bloom and composite passes.
  // second: a scene drawn beside the main one (the reveal's other layer): the light pool is not moved into it.
  warmDraw(scene, layer = -1, post = true, second = false, shadow = true) {
    const r = this.renderer, cam = this.camera;
    this._updateCamera(); if (!second) this._preFrame(scene, 0);
    this._sweep(scene);
    try {
      if (layer < 0) {
        this._shSeen.delete(scene);
        this._scenePasses(scene, this.rtComp, post);
        if (post && !second && !this._grabWarmed) {
          this._grabWarmed = true;
          const fu = this.finalMat.uniforms;
          fu.tComp.value = this.rtComp.texture;
          fu.tCompB.value = this.rtCompB.texture;
          fu.tBloom.value = this.rtB1.texture;
          this._pass(this.finalMat, this.rtGrab);
        }
        return;
      }
      if (shadow) r.shadowMap.needsUpdate = true;
      cam.layers.set(layer);
      r.setRenderTarget(this.rtColor);
      r.render(scene, cam);
    } finally { cam.layers.set(0); cam.layers.enable(1); r.setRenderTarget(null); }
  }

  /** Compile colour-pass (and skinned shadow-depth) programs for `scene` off the main thread against `rtColor` (`LinearSRGBColorSpace` + MRT)
   *  and pre-upload its textures without mutating the currently active scene or `LightRig`. */
  compileSceneAsync(scene) {
    const r = this.renderer, cam = this.camera;
    if (!r || !scene || typeof r.compileAsync !== 'function') return Promise.resolve();
    this._sweep(scene);
    scene.updateMatrixWorld(true);
    /** @type {any} */ let firstSkinned = null;
    scene.traverse((/** @type {any} */ o) => {
      if (o.isSkinnedMesh && o.skeleton) {
        if (!firstSkinned) firstSkinned = o;
        if (!o.skeleton.boneTexture && typeof o.skeleton.computeBoneTexture === 'function') o.skeleton.computeBoneTexture();
        o.skeleton.update();
        if (o.skeleton.boneTexture) r.initTexture(o.skeleton.boneTexture);
      }
      const m = o.material;
      if (!m) return;
      const list = Array.isArray(m) ? m : [m];
      for (let i = 0; i < list.length; i++) {
        const mat = list[i];
        if (!mat) continue;
        if (mat.map && mat.map.isTexture) r.initTexture(mat.map);
        if (mat.uniforms) {
          for (const k in mat.uniforms) {
            const v = mat.uniforms[k] && mat.uniforms[k].value;
            if (v && v.isTexture) r.initTexture(v);
          }
        }
      }
    });
    const prevRt = r.getRenderTarget(), prevMask = cam.layers.mask;
    const pBefore = r.info.programs ? r.info.programs.length : 0;
    /** @type {Promise<any>[]} */ const waits = [];
    cam.layers.set(0); cam.layers.enable(1);
    try {
      r.setRenderTarget(this.rtColor);
      waits.push(r.compileAsync(scene, cam).catch(() => {}));
      if (firstSkinned && !this._skinnedDepthCompiled) {
        this._skinnedDepthCompiled = true;
        const shScene = new THREE.Scene();
        const dBack = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.BackSide });
        const dFront = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.FrontSide });
        const sm1 = new THREE.SkinnedMesh(firstSkinned.geometry, dBack);
        const sm2 = new THREE.SkinnedMesh(firstSkinned.geometry, dFront);
        sm1.bind(firstSkinned.skeleton, firstSkinned.bindMatrix);
        sm2.bind(firstSkinned.skeleton, firstSkinned.bindMatrix);
        sm1.frustumCulled = sm2.frustumCulled = false;
        shScene.add(sm1, sm2);
        shScene.updateMatrixWorld(true);
        r.setRenderTarget(this.rtComp);
        waits.push(r.compileAsync(shScene, cam).catch(() => {}));
      }
    } catch (e) { /* fallback to first-render compile */ }
    finally { r.setRenderTarget(prevRt); cam.layers.mask = prevMask; }
    /** @type {any[]} */ const newProgs = r.info.programs ? r.info.programs.slice(pBefore) : [];
    return Promise.all(waits).then(() => new Promise((res) => {
      let tries = 0;
      const poll = () => {
        if (++tries < 240) {
          for (let i = 0; i < newProgs.length; i++) {
            const pg = newProgs[i];
            if (pg && typeof pg.isReady === 'function' && !pg.isReady()) {
              setTimeout(poll, 16);
              return;
            }
          }
        }
        res(undefined);
      };
      poll();
    }));
  }

  // Frames that are standing or moving slowly are drawn on whole art pixels, so their outlines do not crawl.
  // Positions are put back after the frame is drawn; nothing else ever sees the snapped value.
  _snapModels(scene, dt) {
    if (!this.fxFlags.snap) return;
    const ppu = this.ppu, R = this.right, U = this.up, seen = this._snapSeen, out = this._snapped, kids = scene.children;
    const camX = this.camera.position.dot(R), camY = this.camera.position.dot(U), hw = this.iw / (2 * ppu) + 5, hh = this.ih / (2 * ppu) + 5;
    const hpFrame = /** @type {any} */ (THREE.Object3D)._hpFrame;
    for (let i = 0; i < kids.length; i++) {
      const o = kids[i]; if (!o.visible || o.isLight) continue;
      const kc = o.children ? o.children.length : 0;
      let s = seen.get(o);
      if (!s) { // is this a frame? (its material carries the character mask)
        let ch = false; if (o.isGroup || o.isMesh) o.traverse((c) => { if (!ch && c.isMesh && c.material && c.material.userData && c.material.userData.char && c.material.userData.char.value < 0.75) ch = true; });
        s = { ch, x: o.position.x, y: o.position.y, z: o.position.z, n: (i * 19) % 90, kc }; seen.set(o, s);
      }
      if (!s.ch) {
        if (++s.n > 90) {
          s.n = 0;
          if (kc !== s.kc) seen.delete(o);
        }
        continue;
      }
      const p = o.position, sp = Math.hypot(p.x - s.x, p.y - s.y, p.z - s.z) / Math.max(dt, 0.001); s.x = p.x; s.y = p.y; s.z = p.z;
      if (sp > 3.2 || (o._hpHold !== undefined && o._hpHold === hpFrame)) continue; // quick movement reads better smooth; held rigs stay untouched
      const a = p.x * R.x + p.y * R.y + p.z * R.z, b = p.x * U.x + p.y * U.y + p.z * U.z;
      if (Math.abs(a - camX) > hw || Math.abs(b - camY) > hh) continue;
      const da = Math.round(a * ppu) / ppu - a, db = Math.round(b * ppu) / ppu - b;
      if (Math.abs(da) < 1e-5 && Math.abs(db) < 1e-5) continue;
      out.push(o, p.x, p.y, p.z);
      p.set(p.x + R.x * da + U.x * db, p.y + R.y * da + U.y * db, p.z + R.z * da + U.z * db);
    }
  }

  // ------------------------------------------------------------------ lights, grade, distortion, quality
  // A short-lived (or, with life <= 0, persistent) point light. Returns a handle: move it by setting x/y/z, end it with kill().
  addLight(x, y, z, color = 0xffffff, intensity = 1, radius = 8, life = 0.3, opts = null) {
    if (!this.fxFlags.lights) return null;
    if (this.reduce.flash && life > 0 && life < 0.25) intensity *= 0.45; // quick pops are the flashes people ask to tone down
    return this.lights.add(x, y, z, color, intensity, radius, life, opts);
  }
  // A ring of bent picture spreading from a world point. strength ~0..1, radius in world units.
  shock(x, y, z, strength = 0.6, radius = 8) {
    if (!this.fxFlags.distort || this.reduce.distortion || this._quality === 'low') return;
    if (this._shocks.length >= 4) this._shocks.shift();
    this._shocks.push({ x, y, z, s: Math.min(1.2, strength), r: Math.max(2, radius), age: 0, life: 0.45 + Math.min(0.4, radius * 0.02) });
  }
  // Heat shimmer above a world point. life <= 0 keeps it until the returned handle is killed.
  haze(x, y, z, strength = 0.5, radius = 3, life = 1) {
    if (!this.fxFlags.distort || this.reduce.distortion || this._quality === 'low') return null;
    if (this._hazes.length >= 12) { const i = this._hazes.findIndex((h) => h.life > 0); if (i < 0) return null; this._hazes.splice(i, 1); }
    const h = { x, y, z, s: Math.min(1, strength), r: Math.max(0.5, radius), age: 0, life: life > 0 && isFinite(life) ? life : 0, dead: false, kill() { this.dead = true; } };
    this._hazes.push(h); return h;
  }
  // A named grade ('market', 'war', 'dawn', 'noon', 'golden', 'dusk', 'blackout', 'neon', 'none') or { shadow, high, amt, contrast, paper, outline }. null goes back to the layer's own.
  setGrade(g) { this._grade = !g ? null : typeof g === 'string' ? (GRADES[g] || null) : { ...GRADES.none, amt: 0.8, ...g }; }
  // t 0..1 along the layer's day: morning to golden hour in the market, dusk to blackout in the war layer. Call every frame it should hold; it lapses otherwise.
  setTimeOfDay(t, war = false) { this._tod = t; this._todWar = !!war; this._todFresh = 2; }
  // A backdrop object that slides against the camera: factor 0 = fixed to the world, 1 = fixed to the screen.
  // a finished battle's backdrop stays parented to its dead scene, so the list must be emptied by hand or every old scene is kept alive
  clearParallax() { this._plx.length = 0; this._shSeen = new WeakMap(); }
  addParallax(obj, factor = 0.5) { this._plx.push({ obj, k: factor, bx: obj.position.x, bz: obj.position.z }); return obj; }
  get quality() { return this._quality; }
  set quality(q) {
    q = q === 'low' || q === 'medium' ? q : 'high'; this._quality = q;
    this.lights.cap = q === 'low' ? 4 : q === 'medium' ? 6 : 8;
  }
  // settings: { fxq: 0 low | 1 medium | 2 high, calmFlash: 0|1, calmWarp: 0|1, shake }
  applySettings(s) {
    if (!s) return;
    this.quality = s.fxq === 0 ? 'low' : s.fxq === 1 ? 'medium' : 'high';
    this.reduce.flash = !!s.calmFlash; this.reduce.distortion = !!s.calmWarp; this.reduce.shake = (s.shake ?? 1) < 0.5;
  }
  _preFrame(scene, dt) {
    const L = this.lights, cu = this.composeMat.uniforms, fu = this.finalMat.uniforms, F = this.fxFlags, q = this._quality, t = this.target;
    L.bind(scene);
    // time of day (lapses two frames after the last call, so the hangar keeps its own light)
    if (this._todFresh > 0) { this._todFresh--; L.setTime(this._tod, this._todWar); } else L.setTime(null);
    const day = L.todK >= 0, war = day ? L.war : this._gradeAuto === 'war';
    cu.todTint.value.setRGB(L.tint[0], L.tint[1], L.tint[2]);
    cu.cloud.value = day && !war && F.clouds && q !== 'low' ? 0.15 * (1 - 0.35 * L.todK) : 0;
    if (day && F.shafts && q !== 'low') {
      let sx = 0.7, sy = 0.7;
      if (L.sun && L.sun.userData.dir) { const d = L.sun.userData.dir; sx = d.x * this.right.x + d.z * this.right.z; sy = d.x * this.up.x + d.y * this.up.y + d.z * this.up.z; }
      const sl = Math.hypot(sx + 0.0001, sy) || 1;
      cu.shaft.value.set(war ? 0.5 : 0.09 + 0.15 * L.todK, (sx + 0.0001) / sl, sy / sl, war ? 1 : 0);
      if (war) {
        const at = this.fx.time, tx = cu.texel.value;
        const sw0 = Math.sin(at * 0.23) * 0.6 + 0.45, sw1 = Math.sin(at * 0.34 + 2.1) * 0.6 - 0.45;
        cu.shaftSw.value.set(sw0, sw1, tx.x > 0 ? tx.y / tx.x : 1.78);
        cu.shaftDir.value.set(Math.sin(sw0), -Math.cos(sw0), Math.sin(sw1), -Math.cos(sw1));
      }
    } else cu.shaft.value.x = 0;
    L.update(dt, this.fx.time, t.x, t.y, t.z);
    // grade
    const g = F.grade ? (this._grade || GRADES[this._gradeAuto] || GRADES.none) : GRADES.none;
    fu.gShadow.value.setRGB(g.shadow[0], g.shadow[1], g.shadow[2]); fu.gHigh.value.setRGB(g.high[0], g.high[1], g.high[2]);
    fu.gAmt.value = g.amt; fu.gContrast.value = g.contrast; fu.paper.value = g.paper; cu.outlineSoft.value = g.outline;
    fu.dof.value = F.dof && q === 'high' ? 0.55 : 0;
    SHADE.cfg.value.set(F.ramp ? 1 : 0, q === 'low' ? 6 : 8, F.dither && q !== 'low' ? 0.3 : 0, 0.5);
    cu.innerAmt.value = F.inner && q !== 'low' ? 0.6 : 0; cu.creaseK.value = F.crease ? 1 : 0;
    if (F.bg && this._bgK) cu.bgK.value.set(this._bgK[0], this._bgK[1]); else cu.bgK.value.set(1, 1);
    fu.flashK.value = this.reduce.flash ? 0.3 : 1;
    this.brightMat.uniforms.thresh.value = this.reduce.flash ? 1.25 : 1.05;
    // distortion sources -> screen space
    const ppu = this.ppu, hw = (this.W / this.scale) / 2 / ppu, hh = (this.H / this.scale) / 2 / ppu, cp = this.camera.position;
    const toUv = (o, out) => { const dx = o.x - cp.x, dy = o.y - cp.y, dz = o.z - cp.z; out.x = (dx * this.right.x + dy * this.right.y + dz * this.right.z - this.frac.x / ppu) / hw * 0.5 + 0.5; out.y = (dx * this.up.x + dy * this.up.y + dz * this.up.z - this.frac.y / ppu) / hh * 0.5 + 0.5; };
    const on = F.distort && !this.reduce.distortion && q !== 'low', S = this._shocks, H = this._hazes;
    for (let i = S.length - 1; i >= 0; i--) { S[i].age += dt; if (S[i].age >= S[i].life) S.splice(i, 1); }
    for (let i = H.length - 1; i >= 0; i--) { const h = H[i]; h.age += dt; if (h.dead || (h.life > 0 && h.age >= h.life)) H.splice(i, 1); }
    if (H.length > 4) H.sort((a, b) => ((a.x - t.x) ** 2 + (a.z - t.z) ** 2) - ((b.x - t.x) ** 2 + (b.z - t.z) ** 2));
    let anyDistort = 0;
    for (let i = 0; i < 4; i++) {
      const sv = fu.shocks.value[i], hv = fu.hazes.value[i], s = on ? S[i] : null, h = on ? H[i] : null;
      if (s) { const k = s.age / s.life; toUv(s, sv); sv.z = (s.r * (0.15 + 0.85 * k)) / (2 * hh); sv.w = s.s * 0.014 * (1 - k) * (1 - k); if (sv.w > 0) anyDistort = 1; } else sv.w = 0;
      if (h) { const f = h.life > 0 ? Math.min(1, h.age * 4) * Math.min(1, (h.life - h.age) * 3) : Math.min(1, h.age * 4); toUv(h, hv); hv.y += (h.r * 0.5) / (2 * hh); hv.z = h.r / (2 * hh) * 1.3; hv.w = h.s * 0.0022 * f; if (hv.w > 0) anyDistort = 1; } else hv.w = 0;
    }
    fu.hasDistort.value = anyDistort;
    // parallax backdrops
    this.parallax.x = t.x; this.parallax.z = t.z;
    for (let i = this._plx.length - 1; i >= 0; i--) { const p = this._plx[i]; if (!p.obj.parent) { this._plx.splice(i, 1); continue; } let x = p.bx + t.x * p.k, z = p.bz + t.z * p.k;
      if (F.snap) { // a sliding backdrop moves in whole art pixels, so its edges do not crawl while the camera pans
        // solved for a ground-plane shift, so the backdrop keeps its height
        const R = this.right, U = this.up, y = p.obj.position.y, ia = (x * R.x + y * R.y + z * R.z) * ppu, ib = (x * U.x + y * U.y + z * U.z) * ppu, da = (Math.round(ia) - ia) / ppu, db = (Math.round(ib) - ib) / ppu;
        const det = R.x * U.z - R.z * U.x;
        if (Math.abs(det) > 0.05) { x += (da * U.z - R.z * db) / det; z += (R.x * db - da * U.x) / det; }
      }
      p.obj.position.x = x; p.obj.position.z = z; }
  }

  // Mouse position (client px) -> point on the horizontal plane y = planeY.
  screenToGround(cx, cy, planeY, out) {
    const rect = this._rect || (this._rect = this.canvas.getBoundingClientRect());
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
    const rect = this._rect || (this._rect = this.canvas.getBoundingClientRect());
    const ppu = this.ppu;
    const dx = v.x - this.camera.position.x, dy = v.y - this.camera.position.y, dz = v.z - this.camera.position.z;
    const sx = dx * this.right.x + dy * this.right.y + dz * this.right.z - this.frac.x / ppu;
    const sy = dx * this.up.x + dy * this.up.y + dz * this.up.z - this.frac.y / ppu;
    const hw = (this.W / this.scale) / 2 / ppu, hh = (this.H / this.scale) / 2 / ppu;
    out.x = rect.left + (sx / hw * 0.5 + 0.5) * rect.width;
    out.y = rect.top + (-sy / hh * 0.5 + 0.5) * rect.height;
    return out;
  }

  /**
   * Blit the frame just drawn by `render()` into the 480x270 `rtGrab` GPU render target with zero CPU readback.
   * Pixels are only read back once at mission end (`readGrab`) when the results screen opens.
   * @returns {boolean}
   */
  captureGrab() {
    const r = this.renderer;
    if (!r || !this.rtGrab) return false;
    const gw = 480, gh = 270;
    const W = this.W, H = this.H, sc = this.scale;
    let sw = W, sh = (W * 9) / 16;
    if (sh > H) {
      sh = H;
      sw = (H * 16) / 9;
    }
    const fu = this.finalMat.uniforms;
    const stX = fu.screenTexels.value.x, stY = fu.screenTexels.value.y;
    const frX = fu.frac.value.x, frY = fu.frac.value.y;
    const asp = fu.aspect.value, pxs = fu.pxScale.value;
    fu.screenTexels.value.set(sw / sc, sh / sc);
    fu.frac.value.set(frX + ((W - sw) * 0.5) / sc, frY + ((H - sh) * 0.5) / sc);
    fu.aspect.value = gw / gh;
    fu.pxScale.value = Math.max(1, gh / Math.max(1, sh / sc));
    this._pass(this.finalMat, this.rtGrab);
    fu.screenTexels.value.set(stX, stY);
    fu.frac.value.set(frX, frY);
    fu.aspect.value = asp;
    fu.pxScale.value = pxs;
    r.setRenderTarget(null);
    return true;
  }

  /** @returns {{ raw: Uint8Array, w: number, h: number } | null} */
  readGrab() {
    const r = this.renderer;
    if (!r || !this.rtGrab) return null;
    const w = this.rtGrab.width, h = this.rtGrab.height;
    const raw = this._grabRaw || (this._grabRaw = new Uint8Array(w * h * 4));
    r.readRenderTargetPixels(this.rtGrab, 0, 0, w, h, raw);
    return { raw, w, h };
  }
}
