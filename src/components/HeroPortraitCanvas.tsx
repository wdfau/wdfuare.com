import { useEffect, useRef, useState, type RefObject } from 'react'
import { HERO_PORTRAIT } from '../data/portfolio'
import { FINE_MOTION_QUERY, stepSpring } from '../utils/motion'

const DEPTH_MAP_SRC = './images/portrait-depth.png?v=5'
const SCLERA_MAP_SRC = './images/portrait-sclera.png?v=6'
const RIG_MAP_SRC = './images/portrait-rig.png?v=5'
const EYELID_MAP_SRC = './images/portrait-eyelid.png?v=6'
const UV_PAD = 1.14 // 7% margin on each side so shifted hair/chin never clip at canvas edges

const VERTEX_SHADER = `
attribute vec2 aPos;
varying vec2 vQuadUv;
void main() {
  vQuadUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`

const FRAGMENT_SHADER = `
precision highp float;

uniform sampler2D uColor;
uniform sampler2D uDepth;
uniform sampler2D uSclera;  // RGB = seamless shaded sclera, A = pixel-exact eye aperture mask
uniform sampler2D uRig;     // R = glasses-locked brow mask, G = vertical lid coord [0..1], B = lower-lid/corner muscle mask
uniform sampler2D uEyelid;  // RGB = harmonic-inpainted continuous eyelid skin (preserves lens sheen), A = socket+lash cover mask
uniform float uHasEyeRig;   // 1.0 once eye rig textures finish loading, 0.0 during fallback
uniform vec2 uLook;         // heavier 3D head turn (-1..1, +x right, +y down)
uniform vec2 uGaze;         // faster eye gaze lock (-1..1, +x right, +y down)
uniform float uConverge;    // subtle natural binocular convergence when cursor is very close to eyes (0..1)
uniform float uBlink;       // natural eyelid blink closure (0 = open, 1 = closed)
uniform float uEngage;      // 0 outside proximity zone, 1 inside close magnetic zone
uniform vec2 uTexel;        // 1.0 / depthTexSize
uniform float uPad;

varying vec2 vQuadUv;

// Native portrait dimensions (793 x 922) & exact eye ROI crop bounds (143,378)-(650,618)
const vec2 IMG_SIZE = vec2(793.0, 922.0);
const vec2 ROI_MIN = vec2(143.0 / 793.0, (922.0 - 618.0) / 922.0);
const vec2 ROI_SIZE = vec2(507.0 / 793.0, 240.0 / 922.0);
const vec2 ROI_PX_SIZE = vec2(507.0, 240.0);

float sampleHeight(vec2 uv) {
  vec2 c = clamp(uv, 0.0, 1.0);
  return texture2D(uDepth, c).r;
}

vec4 sampleColorSafe(vec2 uv) {
  if (uv.x <= 0.001 || uv.x >= 0.999 || uv.y <= 0.001 || uv.y >= 0.999) {
    return vec4(0.0);
  }
  return texture2D(uColor, uv);
}

float sq(float v) {
  return v * v;
}

float evalCubic(vec4 p, float u) {
  return ((p.x * u + p.y) * u + p.z) * u + p.w;
}

vec3 renderEyeAndLids(
  vec3 baseColor,
  vec2 px,
  vec2 eyeRoiUv,
  vec4 scleraTex,
  vec4 eyelidTex,
  bool isLeft,
  float midPx,
  float halfPx,
  vec4 pTop,
  vec4 pBot,
  vec2 restCenter,
  float rad,
  float pupilRatio,
  vec2 catchRestPx,
  vec2 catchRadPx,
  vec3 darkBaseCol,
  vec3 shadowBrownCol,
  vec3 causticBrownCol,
  vec2 gazeShiftPx,
  float followDirPx,
  float blinkAmt,
  float eyeActive
) {
  float uRaw = (px.x - midPx) / halfPx;
  // uOutIn: -1 = outer eye corner / wing, +1 = inner nose corner (canthus)
  float uOutIn = isLeft ? uRaw : -uRaw;
  float wingExtL = isLeft ? 1.62 : 1.26;
  float wingExtR = isLeft ? 1.26 : 1.62;
  float yn = px.y / IMG_SIZE.y;
  if (uRaw < -wingExtL || uRaw > wingExtR || yn < 0.532 || yn > 0.628) {
    return baseColor;
  }

  // V6 Precision Architecture:
  // During ALL open mouse gazes (blinkAmt == 0), 100% of June's real Blender Cycles 3D bevel-lit
  // upper lashes, eyelids, and pink inner tear ducts are preserved via subtle vertical arch follow
  // (followDirPx). Synthetic 3D spherical eyelid skin & bevel-lit closing lash run ONLY during blink!
  float cUp = clamp(blinkAmt, 0.0, 1.0);
  float cLow = clamp(blinkAmt, 0.0, 1.0);

  float uWing = clamp(uRaw, -1.04, 1.04);
  float centerBell = clamp(1.0 - uRaw * uRaw, 0.0, 1.0);
  float ytWing = evalCubic(pTop, uWing);
  float ybWing = evalCubic(pBot, uWing);
  float ytLive = ytWing + followDirPx * pow(max(centerBell, 0.0001), 1.35);

  // Harmonized symmetrical closed-eye crease sitting cleanly along the natural lower-lid margin
  float meetFrac = isLeft ? (0.83 + 0.11 * centerBell) : (0.82 + 0.11 * centerBell);
  float yMeet = mix(ytWing, ybWing, meetFrac);

  // 3D spherical eyeball arch hold keeps the descending eyelid gracefully arched over the convex
  // corneal dome until ~66% closure, then wraps smoothly into a single serene closed-eye crescent.
  float archHold = sin(cUp * 3.14159265) * (1.0 - smoothstep(0.66, 1.0, cUp));
  float archLift = (isLeft ? 5.4 : 6.8) * archHold * centerBell;
  float yUp = min(mix(ytLive, yMeet, cUp) - archLift, yMeet);
  // Rising lower eyelid cushion sweeps smoothly from ybWing + 4.2 to yMeet (erasing static lower rim cleanly!)
  float yLow = mix(ybWing + 4.2, yMeet, cLow);

  vec3 col = baseColor;

  // A. Studio-grade Retina Pixar iris + concave Cycles caustic + micro stroma + optical bloom catchlight
  float eyeAp = scleraTex.a;
  if (eyeAp > 0.004 && eyeActive > 0.001) {
    // When open, clip cleanly behind the real Cycles upper lash curve (ytLive)
    float realLidClip = cUp < 0.01 ? smoothstep(ytLive - 0.8, ytLive + 0.9, px.y) : 1.0;
    float apMask = eyeAp * realLidClip * eyeActive;

    vec2 ic = restCenter + gazeShiftPx;

    // Keep the Pixar iris a true crisp round human circle (subtle 2.5% real-eye cos(13deg) perspective)
    float turnFrac = clamp(abs(gazeShiftPx.x) / 19.5, 0.0, 1.0);
    float squashX = 1.0 / (1.0 - 0.025 * turnFrac);
    float squashY = 1.0 / (1.0 - 0.015 * abs(uGaze.y));
    vec2 d = vec2((px.x - ic.x) * squashX, (px.y - ic.y) * squashY);
    float rn = length(d) / rad;
    vec2 dn = d / rad;

    // Multi-layered Blender Cycles concave corneal caustic (key light 1:30 -> glowing 7:00 warm mahogany)
    float causticDot = dn.x * (-0.46) + dn.y * 0.89;
    float causticMask =
      smoothstep(-0.22, 0.64, causticDot) *
      smoothstep(0.36, 0.68, rn) *
      (1.0 - smoothstep(0.80, 0.96, rn));
    float shadowBand = smoothstep(-0.38, 0.48, dn.y) * (1.0 - smoothstep(0.82, 0.96, rn));

    // Ultra-delicate low-contrast organic radial iris stroma fibers + warm inner collarette glow
    float ang = (abs(d.x) + abs(d.y)) > 0.001 ? atan(d.y, d.x) : 0.0;
    float fibers = 0.5 + 0.28 * sin(ang * 23.0 + rn * 2.4) + 0.22 * cos(ang * 37.0 - rn * 1.8);
    float collarette = exp(-sq((rn - 0.59) / 0.11)) * smoothstep(-0.10, 0.65, causticDot);

    vec3 irisCol = mix(darkBaseCol, shadowBrownCol, shadowBand * 0.72);
    irisCol = mix(irisCol, causticBrownCol * (0.93 + 0.14 * fibers), causticMask);
    irisCol += vec3(0.075, 0.036, 0.010) * (collarette * 0.65);

    // Soft photographic feathered limbal ring (never a hard cartoon outline)
    float limbal = smoothstep(0.77, 0.96, rn);
    irisCol *= (1.0 - 0.84 * limbal);

    // Soft-edged deep velvety cool-black Cycles pupil core
    float pDist = length(d - vec2(0.7, -1.1)) / rad;
    float pupilMask = 1.0 - smoothstep(pupilRatio - 0.062, pupilRatio + 0.056, pDist);
    irisCol = mix(irisCol, vec3(0.010, 0.011, 0.020), pupilMask);

    float irisAlpha = 1.0 - smoothstep(0.945, 1.025, rn);

    // Curved upper-lid penumbra AO + delicate wet lower-lid tear meniscus
    float distBelowUp = px.y - yUp;
    float irisAO = mix(0.26, 1.0, smoothstep(-0.5, 11.0, distBelowUp));
    float sclTopMin = mix(0.76, 0.46, smoothstep(0.0, 0.45, cUp));
    float scleraAO = mix(sclTopMin, 1.0, smoothstep(-0.5, 9.5, distBelowUp));
    float sclCornerAO = 1.0 - 0.14 * smoothstep(0.62, 1.02, abs(uRaw));
    float lowAO = mix(0.84, 1.0, smoothstep(0.0, 4.5, ybWing - px.y));

    vec3 sclCol = scleraTex.rgb * (scleraAO * sclCornerAO * lowAO);
    // Crisp curved vertical glass-refraction wet highlight tucked inside viewer's left outer corner
    if (isLeft) {
      float curvX = 223.8 + 0.032 * sq(px.y - 533.0);
      float wetSliver =
        exp(-sq((px.x - curvX) / 2.2) - sq((px.y - 533.5) / 6.8)) *
        (1.0 - irisAlpha) *
        smoothstep(1.5, 6.0, distBelowUp);
      sclCol = clamp(sclCol + vec3(0.36, 0.44, 0.54) * wetSliver, 0.0, 1.0);
    }
    // Delicate lower wet tear meniscus along the bottom eyelid edge
    float meniscus =
      exp(-sq((ybWing - px.y - 1.6) / 1.1)) *
      pow(max(centerBell, 0.0001), 0.8) *
      (1.0 - smoothstep(0.0, 0.25, cUp));
    sclCol = clamp(sclCol + vec3(0.045, 0.050, 0.060) * meniscus, 0.0, 1.0);
    // Soft wet limbal contact shadow around iris edge
    float rimZone = step(0.96, rn);
    sclCol *= (1.0 - 0.10 * exp(-sq((rn - 1.03) / 0.09)) * rimZone);

    // Post-AO studio softbox corneal catchlight + delicate sub-pixel optical bloom!
    float clFollowY = gazeShiftPx.y < 0.0 ? 0.55 : 0.90;
    vec2 clPos = restCenter + catchRestPx + vec2(gazeShiftPx.x * 0.92, gazeShiftPx.y * clFollowY);
    vec2 clDelta = (px - clPos) / catchRadPx;
    float clDist = length(clDelta);
    float clLidGate = smoothstep(0.5, 3.2, distBelowUp);
    float clCore = (1.0 - smoothstep(0.62, 1.00, clDist)) * (1.0 - smoothstep(0.84, 0.96, rn)) * clLidGate;
    float clBloom = exp(-1.7 * clDist * clDist) * (1.0 - smoothstep(0.86, 0.98, rn)) * clLidGate * 0.16;

    vec3 irisLit = clamp(irisCol * (irisAO * lowAO) + vec3(0.92, 0.95, 1.0) * clBloom, 0.0, 1.0);
    irisLit = mix(irisLit, vec3(0.996, 0.998, 1.0), clCore);
    vec3 eyeball = mix(sclCol, irisLit, irisAlpha);
    col = mix(col, eyeball, apMask);
  }

  // B. Cinema-grade 3D spherical-dome blink (runs ONLY during active blink — zero synthetic lid during open gazes!)
  float lidCover = eyelidTex.a;
  if (lidCover <= 0.004 || cUp <= 0.003) {
    return col;
  }

  // Immediate crisp lash handoff (100% static lash erased by ~1px drop -> ZERO double-lash flicker!)
  float eraseAmt = smoothstep(0.002, 0.024, cUp);

  // Subtle downward physical skin-stretch as the upper eyelid glides across the globe
  float stretchY = cUp * 3.2 * centerBell * smoothstep(ytWing - 15.0, max(yUp, ytWing - 14.0), px.y);
  vec2 stretchUv = clamp(vec2(eyeRoiUv.x, eyeRoiUv.y + stretchY / ROI_PX_SIZE.y), 0.002, 0.998);
  vec3 skinBase = texture2D(uEyelid, stretchUv).rgb;

  // 3D spherical eyeball-dome lighting + warm SSS + satin specular
  float domeTop = ytWing - 15.0;
  float domeSpan = max(yUp - domeTop, 10.0);
  float syDome = clamp(((px.y - domeTop) / domeSpan) * 2.0 - 1.0, -1.2, 1.2);
  float sxDome = clamp(uRaw - uGaze.x * 0.18, -1.25, 1.25);

  float nx = sxDome * 0.54;
  float ny = syDome * 0.62;
  float nz = sqrt(max(0.24, 1.0 - 0.30 * (nx * nx + ny * ny)));
  vec3 nLid = normalize(vec3(nx, ny, nz));
  vec3 lLid = normalize(vec3(0.28 + uLook.x * 0.22, -0.40 - uLook.y * 0.16, 0.872));
  float ndotl = max(dot(nLid, lLid), 0.0);

  float domeAmt = smoothstep(0.08, 0.62, cUp) * clamp(centerBell * 1.25, 0.0, 1.0);
  float domeShade = 1.0 + domeAmt * ((ndotl - 0.76) * 0.34);
  float cornerAO = 1.0 - domeAmt * 0.11 * smoothstep(0.55, 1.05, abs(uRaw));

  vec3 hLid = normalize(lLid + vec3(0.0, 0.0, 1.0));
  float domeSpec = pow(max(dot(nLid, hLid), 0.0), 15.0) * 0.052 * domeAmt;

  float sssBand = exp(-sq((syDome - 0.35) / 0.52)) * centerBell * domeAmt;
  vec3 sssCol = isLeft ? vec3(0.042, 0.013, 0.006) : vec3(0.048, 0.015, 0.007);
  float lipHi = exp(-sq((yUp - px.y - 5.6) / 2.2)) * (0.036 * smoothstep(0.14, 0.55, cUp) * centerBell);

  float lensU = 1.0 - smoothstep(-1.08, -0.25, uOutIn);
  vec3 lensTint = isLeft ? vec3(0.030, 0.040, 0.068) : vec3(0.016, 0.022, 0.038);
  vec3 lensGlaze = lensTint * (lensU * domeAmt * 0.42);

  vec3 upperSkin = skinBase * (domeShade * cornerAO);
  upperSkin += sssCol * sssBand;
  upperSkin += vec3(1.0, 0.94, 0.90) * (domeSpec + lipHi);
  upperSkin += lensGlaze;
  upperSkin = clamp(upperSkin, 0.0, 1.0);

  // Seamless upper lid overlay (100% erases static upper lash, outer wing/tail, and inner corner stub!)
  float aboveUpEdge = 1.0 - smoothstep(yUp - 0.85, yUp + 0.85, px.y);
  float wingErase = (1.0 - smoothstep(-1.44, -0.82, uOutIn)) * (1.0 - smoothstep(ybWing + 5.5, ybWing + 10.5, px.y));
  float innerErase = smoothstep(0.86, 1.06, uOutIn) * (1.0 - smoothstep(ybWing + 3.0, ybWing + 7.5, px.y));
  float upSkinMask = lidCover * max(aboveUpEdge, max(wingErase, innerErase)) * eraseAmt;
  col = mix(col, upperSkin, upSkinMask);

  // Smooth rising lower eyelid cushion strictly below yLow: cleanly sweeps away static lower dark rim
  // so half-closed and closed eyes NEVER show a peeling double bottom line!
  if (cLow > 0.01) {
    float lowFade = smoothstep(0.02, 0.22, cLow);
    float belowLowEdge = smoothstep(yLow - 1.0, yLow + 0.8, px.y);
    float lowPillowHi = exp(-sq((px.y - yLow - 4.2) / 2.8)) * centerBell * cLow * 0.028;
    vec3 lowSkin = clamp(eyelidTex.rgb + vec3(1.0, 0.93, 0.88) * lowPillowHi, 0.0, 1.0);
    float insideLowerBand = 1.0 - smoothstep(ybWing + 6.0, ybWing + 11.0, px.y);
    float lowMask = clamp(lidCover * 1.45, 0.0, 1.0) * belowLowEdge * lowFade * insideLowerBand;
    col = mix(col, lowSkin, lowMask);
  }

  // 3D-sculpted bevel-lit closing lash fold (soft warm-espresso core + satin 3D top bevel + warm AO crease)
  float outerReach = -1.16 + 0.12 * cUp;
  float taperOuter = smoothstep(outerReach, -0.78, uOutIn);
  float taperInner = 1.0 - smoothstep(0.74, 1.01, uOutIn);
  float lashEnv = taperOuter * taperInner;
  float outerFullness = exp(-sq((uOutIn + 0.28) / 0.56));
  float baseThick = 1.5 + (3.8 + 1.4 * outerFullness) * pow(max(lashEnv, 0.0001), 0.68);
  float lashThickPx = baseThick * (1.0 - 0.42 * cUp);

  float creaseAoUp =
    exp(-sq((yUp - lashThickPx - px.y) / 2.4)) *
    smoothstep(yUp - lashThickPx - 5.5, yUp - lashThickPx + 0.5, px.y) *
    lashEnv * 0.34;
  float creaseAoDn =
    exp(-sq((px.y - yUp - 1.8) / 2.4)) *
    smoothstep(yUp - 0.5, yUp + 1.2, px.y) *
    lashEnv * smoothstep(0.45, 1.0, cUp) * 0.30;
  float lashCore =
    smoothstep(yUp - lashThickPx - 0.9, yUp - lashThickPx + 0.8, px.y) *
    (1.0 - smoothstep(yUp - 0.6, yUp + 0.95, px.y)) *
    lashEnv;
  float lashBevel = exp(-sq((px.y - (yUp - lashThickPx * 0.68)) / 0.95)) * (0.45 + 0.55 * centerBell);
  vec3 bevelTint = isLeft ? vec3(0.075, 0.088, 0.115) : vec3(0.082, 0.054, 0.044);
  vec3 lashCol = vec3(0.026, 0.017, 0.017) + bevelTint * lashBevel;

  float lashGate = clamp(lidCover * 2.5, 0.0, 1.0) * eraseAmt;
  col = mix(col, col * vec3(0.52, 0.38, 0.33), creaseAoDn * lashGate);
  col = mix(col, col * vec3(0.50, 0.36, 0.31), creaseAoUp * lashGate);
  col = mix(col, lashCol, lashCore * lashGate);

  return col;
}

void main() {
  // Map padded quad UV [0..1] back to exact portrait UV [0..1]
  vec2 baseUv = (vQuadUv - 0.5) * uPad + 0.5;

  // Exact zero-modification passthrough at rest (100% identical to original portrait.webp)
  float motionMag = length(uLook) + length(uGaze) + uEngage + uBlink;
  if (motionMag < 0.0008) {
    gl_FragColor = sampleColorSafe(baseUv);
    return;
  }

  // 1. 18-step ray-marched Parallax Occlusion Mapping (POM) pivoted at mid-face depth (0.50).
  // Calibrated with planarized frontal eye-socket depth so the head turns richly in 3D while
  // both eyes, round eyeballs, and glasses frames stay 100% undistorted in all 4 corners!
  const float REF_DEPTH = 0.50;
  vec2 maxShift = vec2(uLook.x * 0.048, -uLook.y * 0.036);

  vec2 topUv = baseUv - (1.0 - REF_DEPTH) * maxShift;
  vec2 botUv = baseUv - (0.0 - REF_DEPTH) * maxShift;
  vec2 rayDelta = botUv - topUv;

  const int STEPS = 18;
  float stepH = 1.0 / float(STEPS);
  float curLayer = 1.0;
  vec2 curUv = topUv;
  vec2 stepUv = rayDelta * stepH;

  float prevLayer = curLayer;
  vec2 prevUv = curUv;
  float curDepth = sampleHeight(curUv);

  for (int i = 0; i < STEPS; i++) {
    if (curDepth >= curLayer) {
      break;
    }
    prevLayer = curLayer;
    prevUv = curUv;
    curLayer -= stepH;
    curUv += stepUv;
    curDepth = sampleHeight(curUv);
  }

  // 4-step binary refinement for silky sub-pixel intersection
  vec2 loUv = prevUv;
  vec2 hiUv = curUv;
  float loLayer = prevLayer;
  float hiLayer = curLayer;
  for (int j = 0; j < 4; j++) {
    vec2 midUv = 0.5 * (loUv + hiUv);
    float midLayer = 0.5 * (loLayer + hiLayer);
    float midDepth = sampleHeight(midUv);
    if (midDepth >= midLayer) {
      hiUv = midUv;
      hiLayer = midLayer;
    } else {
      loUv = midUv;
      loLayer = midLayer;
    }
  }
  vec2 finalUv = 0.5 * (loUv + hiUv);

  // 2. Periorbital eye-muscle & eyebrow micro-rig (rigid black glasses frame is masked out = 0 bend!)
  vec2 roiUv = (finalUv - ROI_MIN) / ROI_SIZE;
  bool inRoi = (uHasEyeRig > 0.5) && roiUv.x > 0.0 && roiUv.x < 1.0 && roiUv.y > 0.0 && roiUv.y < 1.0;

  vec2 sampleUv = finalUv;
  float gazeUp = max(0.0, -uGaze.y);
  float gazeDown = max(0.0, uGaze.y);
  // Real-Cycles upper-lid micro-follow during open vertical gazes (+px = gently curves real 3D upper lash down)
  float followDirPx = (gazeDown * 2.8 - gazeUp * 1.4) * (1.0 - smoothstep(0.0, 0.12, uBlink));

  if (inRoi) {
    vec3 rig = texture2D(uRig, roiUv).rgb;
    float browMask = rig.r;
    float lowerMask = rig.b;

    // Independent asymmetric eyebrow reaction (leading brow arches slightly higher in curiosity)
    float isRightSide = step(0.508, finalUv.x);
    float sideSign = isRightSide * 2.0 - 1.0; // -1 left brow, +1 right brow
    float browLiftPx = gazeUp * 4.8 - gazeDown * 2.2 + uGaze.x * sideSign * 1.6 - uBlink * 1.2;
    float browShiftXPx = uGaze.x * 2.2;

    // Gentle under-eye cheek micro-follow (rig.b is strictly zeroed inside & around both eye
    // apertures so the almond eye shape and round eyeballs NEVER shear or flatten!)
    float lowerLiftPx = uEngage * 0.5 + gazeUp * 1.1 - gazeDown * 0.8 + uBlink * 1.6;
    float lowerShiftXPx = uGaze.x * 0.8;

    // Silky vertical micro-follow strictly along the real Blender Cycles upper lid & lash
    // (safely guarded below the black glasses top rim & pinned to 0 at eye corners!)
    vec2 pxBase = vec2(finalUv.x * IMG_SIZE.x, (1.0 - finalUv.y) * IMG_SIZE.y);
    float lidShiftDownPx = 0.0;
    if (abs(followDirPx) > 0.01) {
      float uFL = (pxBase.x - 275.50) / 60.00;
      float bellL = pow(max(clamp(1.0 - uFL * uFL, 0.0, 1.0), 0.0001), 1.35) * step(abs(uFL), 1.0);
      float ytL = evalCubic(vec4(0.5841, 25.5508, 2.9246, 513.8045), clamp(uFL, -1.02, 1.02));
      float bandL = smoothstep(497.0, 507.0, pxBase.y) * (1.0 - smoothstep(ytL - 1.0, ytL + 6.0, pxBase.y));

      float uFR = (pxBase.x - 527.00) / 56.50;
      float bellR = pow(max(clamp(1.0 - uFR * uFR, 0.0, 1.0), 0.0001), 1.35) * step(abs(uFR), 1.0);
      float ytR = evalCubic(vec4(-0.5292, 16.2956, -3.8322, 516.4835), clamp(uFR, -1.02, 1.02));
      float bandR = smoothstep(497.0, 507.0, pxBase.y) * (1.0 - smoothstep(ytR - 1.0, ytR + 6.0, pxBase.y));

      lidShiftDownPx = followDirPx * (bellL * bandL + bellR * bandR);
    }

    vec2 muscleShiftPx = vec2(
      browMask * browShiftXPx + lowerMask * lowerShiftXPx,
      browMask * browLiftPx + lowerMask * lowerLiftPx - lidShiftDownPx
    );
    // Subtract shift in bottom-up UV so +Y lifts features upward on screen, -Y lowers upper lid cleanly
    sampleUv -= muscleShiftPx / IMG_SIZE;
  }

  vec4 tex = sampleColorSafe(sampleUv);
  float alpha = tex.a;
  if (alpha < 0.004) {
    discard;
  }
  vec3 color = clamp(tex.rgb / max(alpha, 0.004), 0.0, 1.0);

  // 3. Real-time studio-grade Pixar eye-gaze & cinema 3D blink compositing
  if (inRoi) {
    vec2 eyeRoiUv = (sampleUv - ROI_MIN) / ROI_SIZE;
    if (eyeRoiUv.x > 0.0 && eyeRoiUv.x < 1.0 && eyeRoiUv.y > 0.0 && eyeRoiUv.y < 1.0) {
      vec4 scleraTex = texture2D(uSclera, eyeRoiUv);
      vec4 eyelidTex = texture2D(uEyelid, eyeRoiUv);
      if (scleraTex.a > 0.004 || eyelidTex.a > 0.004) {
        float eyeActive = smoothstep(0.0, 0.045, length(uGaze) + uBlink * 2.5);
        if (eyeActive > 0.001) {
          vec2 px = vec2(sampleUv.x * IMG_SIZE.x, (1.0 - sampleUv.y) * IMG_SIZE.y);
          // Real-human Hering's-Law binocular coupling: both eyes turn smoothly together with
          // comfortable real-human travel (19.5px outer / 9.5px inner) while vertical gaze stays crisp.
          float gyBase = uGaze.y < 0.0 ? uGaze.y * 4.2 : uGaze.y * 6.8;
          float arcY = 0.6 * sq(uGaze.x);
          if (sampleUv.x < 0.508) {
            float gxL = uGaze.x < 0.0 ? uGaze.x * 19.5 : uGaze.x * 9.5;
            vec2 gShiftL = vec2(gxL, gyBase + arcY);
            color = renderEyeAndLids(
              color,
              px,
              eyeRoiUv,
              scleraTex,
              eyelidTex,
              true,
              275.50,
              60.00,
              vec4(0.5841, 25.5508, 2.9246, 513.8045),
              vec4(1.8921, -19.6211, 3.5460, 561.5890),
              vec2(286.82, 526.76),
              29.95,
              0.505,
              vec2(16.53, -1.80),
              vec2(5.5, 3.4),
              vec3(0.040, 0.019, 0.019),
              vec3(0.092, 0.042, 0.028),
              vec3(0.248, 0.128, 0.062),
              gShiftL,
              followDirPx,
              uBlink,
              eyeActive
            );
          } else {
            float gxR = uGaze.x < 0.0 ? uGaze.x * 9.5 : uGaze.x * 19.5;
            vec2 gShiftR = vec2(gxR, gyBase + arcY);
            color = renderEyeAndLids(
              color,
              px,
              eyeRoiUv,
              scleraTex,
              eyelidTex,
              false,
              527.00,
              56.50,
              vec4(-0.5292, 16.2956, -3.8322, 516.4835),
              vec4(-5.9118, -22.0716, 0.8499, 562.5252),
              vec2(516.90, 524.31),
              30.85,
              0.542,
              vec2(17.42, -2.70),
              vec2(5.9, 3.8),
              vec3(0.038, 0.018, 0.016),
              vec3(0.106, 0.049, 0.027),
              vec3(0.296, 0.155, 0.068),
              gShiftR,
              followDirPx,
              uBlink,
              eyeActive
            );
          }
        }
      }
    }
  }

  // 4. True 3D volumetric normal-map studio relighting & Fresnel rim light
  vec3 dInfo = texture2D(uDepth, clamp(finalUv, 0.0, 1.0)).rgb;
  float specMask = dInfo.g;
  float rimMask = dInfo.b;

  vec2 e = uTexel * 1.8;
  float hL = sampleHeight(finalUv - vec2(e.x, 0.0));
  float hR = sampleHeight(finalUv + vec2(e.x, 0.0));
  float hD = sampleHeight(finalUv - vec2(0.0, e.y));
  float hU = sampleHeight(finalUv + vec2(0.0, e.y));
  vec3 N = normalize(vec3((hL - hR) * 4.4, (hD - hU) * 4.4, 1.0));

  vec3 L = normalize(vec3(uLook.x * 1.15, -uLook.y * 0.95 + 0.18, 1.05));
  vec3 Lrest = normalize(vec3(0.0, 0.18, 1.05));
  vec3 V = normalize(vec3(uLook.x * 0.25, -uLook.y * 0.2, 1.0));

  float diffDelta = dot(N, L) - dot(N, Lrest);
  float lightWeight = clamp(length(uLook) * 1.2, 0.0, 1.0) * (0.68 + 0.32 * uEngage);

  vec3 warmKey = vec3(1.05, 0.98, 0.90);
  vec3 coolFill = vec3(0.80, 0.89, 1.05);
  vec3 relight = diffDelta >= 0.0
    ? color * (1.0 + diffDelta * 0.24 * lightWeight) + warmKey * (diffDelta * 0.030 * lightWeight)
    : color * (1.0 + diffDelta * 0.21 * lightWeight) * mix(vec3(1.0), coolFill, clamp(-diffDelta * 0.50 * lightWeight, 0.0, 0.28));

  vec3 H = normalize(L + V);
  float ndoth = max(dot(N, H), 0.0);
  float broadSpec = pow(ndoth, 13.0) * 0.15 * specMask;
  float tightSpec = pow(ndoth, 44.0) * 0.32 * smoothstep(0.30, 0.95, specMask);
  vec3 specCol = mix(vec3(1.0, 0.96, 0.90), vec3(0.86, 0.94, 1.0), 0.45);
  relight += specCol * (broadSpec + tightSpec) * lightWeight;

  float rimAlign = clamp(dot(normalize(vec2(N.x, N.y) + vec2(0.0001)), normalize(vec2(uLook.x, -uLook.y) + vec2(0.0001))), 0.0, 1.0);
  float rimGlow = rimMask * rimAlign * pow(1.0 - max(N.z, 0.0), 0.52) * 0.32 * lightWeight;
  relight += vec3(0.76, 0.89, 1.0) * rimGlow;

  vec3 finalRgb = clamp(mix(color, relight, clamp(lightWeight * 1.25, 0.0, 1.0)), 0.0, 1.0);
  gl_FragColor = vec4(finalRgb * alpha, alpha);
}
`

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, src)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader)
    return null
  }
  return shader
}

function createTexture(
  gl: WebGLRenderingContext,
  image: HTMLImageElement,
  premultiplyAlpha = false,
): WebGLTexture | null {
  const tex = gl.createTexture()
  if (!tex) return null
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiplyAlpha ? 1 : 0)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
  return tex
}

interface HeroPortraitCanvasProps {
  heroRef: RefObject<HTMLElement>
  anchorRef: RefObject<HTMLDivElement>
  moverRef: RefObject<HTMLDivElement>
  headlineDepthRef: RefObject<HTMLDivElement>
}

export function HeroPortraitCanvas({
  heroRef,
  anchorRef,
  moverRef,
  headlineDepthRef,
}: HeroPortraitCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [glReady, setGlReady] = useState(false)

  useEffect(() => {
    const hero = heroRef.current
    const mover = moverRef.current
    const canvas = canvasRef.current
    if (!hero || !mover || !canvas) return

    const pointerQuery = window.matchMedia(FINE_MOTION_QUERY)
    let disposed = false
    let isHeroInView = true
    let listenersAttached = false
    let rafId = 0
    let lastTs = 0
    let blinkTimerId = 0
    let blinkStartMs = -1
    let currentBlink = 0
    let pendingDoubleBlink = false
    const BLINK_CLOSE_MS = 64
    const BLINK_HOLD_MS = 24
    const BLINK_OPEN_MS = 132
    const BLINK_TOTAL_MS = BLINK_CLOSE_MS + BLINK_HOLD_MS + BLINK_OPEN_MS

    // WebGL handles (falls back seamlessly to original <img> if unavailable)
    let gl: WebGLRenderingContext | null = null
    let program: WebGLProgram | null = null
    let uLookLoc: WebGLUniformLocation | null = null
    let uGazeLoc: WebGLUniformLocation | null = null
    let uConvergeLoc: WebGLUniformLocation | null = null
    let uBlinkLoc: WebGLUniformLocation | null = null
    let uEngageLoc: WebGLUniformLocation | null = null
    let uTexelLoc: WebGLUniformLocation | null = null
    let uHasEyeRigLoc: WebGLUniformLocation | null = null
    let colorTex: WebGLTexture | null = null
    let depthTex: WebGLTexture | null = null
    let scleraTex: WebGLTexture | null = null
    let rigTex: WebGLTexture | null = null
    let eyelidTex: WebGLTexture | null = null
    let quadBuf: WebGLBuffer | null = null
    let webglActive = false
    let hasEyeRig = false

    // Two-speed biological springs: EYES lock fast onto cursor first, heavier 3D HEAD follows!
    let targetLookX = 0
    let targetLookY = 0
    let targetGazeX = 0
    let targetGazeY = 0
    let targetConverge = 0
    let targetTx = 0
    let targetTy = 0
    let targetEngage = 0

    const springLookX = { value: 0, velocity: 0 }
    const springLookY = { value: 0, velocity: 0 }
    const springGazeX = { value: 0, velocity: 0 }
    const springGazeY = { value: 0, velocity: 0 }
    const springConverge = { value: 0, velocity: 0 }
    const springTx = { value: 0, velocity: 0 }
    const springTy = { value: 0, velocity: 0 }
    const springEngage = { value: 0, velocity: 0 }

    const GAZE_STIFFNESS = 0.24
    const GAZE_DAMPING = 0.72
    const LOOK_STIFFNESS = 0.088
    const LOOK_DAMPING = 0.78
    const POS_STIFFNESS = 0.105
    const POS_DAMPING = 0.76

    const syncCanvasSize = () => {
      if (!gl || !canvas || !anchorRef.current) return
      const rect = anchorRef.current.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = Math.max(1, Math.round(rect.width * UV_PAD * dpr))
      const h = Math.max(1, Math.round(rect.height * UV_PAD * dpr))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      gl.viewport(0, 0, w, h)
    }

    const renderWebGL = () => {
      if (!gl || !program || !webglActive) return
      gl.useProgram(program)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform2f(uLookLoc, springLookX.value, springLookY.value)
      gl.uniform2f(uGazeLoc, springGazeX.value, springGazeY.value)
      gl.uniform1f(uConvergeLoc, Math.max(0, springConverge.value))
      gl.uniform1f(uBlinkLoc, currentBlink)
      gl.uniform1f(uEngageLoc, Math.max(0, springEngage.value))
      gl.uniform1f(uHasEyeRigLoc, hasEyeRig ? 1 : 0)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }

    const applyFrame = () => {
      const tx = springTx.value
      const ty = springTy.value
      const engage = Math.max(0, springEngage.value)
      const scale = 1 + engage * 0.026

      // Pure translation + subtle Z-lift (zero flat cardboard rotateX/Y skew!)
      mover.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`

      const headlineLayer = headlineDepthRef.current
      if (headlineLayer) {
        const hx = -(springLookX.value * 11 + tx * 0.12)
        const hy = -(springLookY.value * 7 + ty * 0.08)
        headlineLayer.style.transform = `translate3d(${hx.toFixed(2)}px, ${hy.toFixed(2)}px, 0)`
      }

      renderWebGL()
    }

    const clearIdleTransforms = () => {
      mover.style.transform = ''
      if (headlineDepthRef.current) headlineDepthRef.current.style.transform = ''
      renderWebGL()
    }

    const clearBlinkTimer = () => {
      if (blinkTimerId) {
        window.clearTimeout(blinkTimerId)
        blinkTimerId = 0
      }
    }

    const resetImmediate = () => {
      clearBlinkTimer()
      blinkStartMs = -1
      currentBlink = 0
      if (rafId) {
        window.cancelAnimationFrame(rafId)
        rafId = 0
      }
      lastTs = 0
      targetLookX = 0
      targetLookY = 0
      targetGazeX = 0
      targetGazeY = 0
      targetConverge = 0
      targetTx = 0
      targetTy = 0
      targetEngage = 0
      for (const s of [
        springLookX,
        springLookY,
        springGazeX,
        springGazeY,
        springConverge,
        springTx,
        springTy,
        springEngage,
      ]) {
        s.value = 0
        s.velocity = 0
      }
      clearIdleTransforms()
    }

    const scheduleNextBlink = (isDoubleFollowUp = false) => {
      clearBlinkTimer()
      if (disposed || !hasEyeRig || !isHeroInView || document.hidden || !pointerQuery.matches) return
      const delayMs = isDoubleFollowUp ? 210 + Math.random() * 90 : 3800 + Math.random() * 2900
      pendingDoubleBlink = !isDoubleFollowUp && Math.random() < 0.15
      blinkTimerId = window.setTimeout(() => {
        blinkTimerId = 0
        if (disposed || !hasEyeRig || !isHeroInView || document.hidden || !pointerQuery.matches) return
        blinkStartMs = performance.now()
        ensureLoop()
      }, delayMs)
    }

    const tick = (now: number) => {
      if (disposed || !isHeroInView || document.hidden || !pointerQuery.matches) {
        rafId = 0
        lastTs = 0
        return
      }

      const dtSec = lastTs > 0 ? (now - lastTs) / 1000 : 1 / 60
      lastTs = now

      let blinking = false
      if (blinkStartMs >= 0) {
        const elapsed = now - blinkStartMs
        if (elapsed >= BLINK_TOTAL_MS) {
          blinkStartMs = -1
          currentBlink = 0
          const runDouble = pendingDoubleBlink
          pendingDoubleBlink = false
          scheduleNextBlink(runDouble)
        } else if (elapsed < BLINK_CLOSE_MS) {
          const t = elapsed / BLINK_CLOSE_MS
          currentBlink = Math.pow(t, 1.45)
          blinking = true
        } else if (elapsed < BLINK_CLOSE_MS + BLINK_HOLD_MS) {
          currentBlink = 1
          blinking = true
        } else {
          const t = (elapsed - BLINK_CLOSE_MS - BLINK_HOLD_MS) / BLINK_OPEN_MS
          currentBlink = Math.pow(1 - t, 1.65)
          blinking = true
        }
      }

      const m1 = stepSpring(springLookX, targetLookX, LOOK_STIFFNESS, LOOK_DAMPING, dtSec)
      const m2 = stepSpring(springLookY, targetLookY, LOOK_STIFFNESS, LOOK_DAMPING, dtSec)
      const m3 = stepSpring(springGazeX, targetGazeX, GAZE_STIFFNESS, GAZE_DAMPING, dtSec)
      const m4 = stepSpring(springGazeY, targetGazeY, GAZE_STIFFNESS, GAZE_DAMPING, dtSec)
      const m5 = stepSpring(springConverge, targetConverge, GAZE_STIFFNESS, GAZE_DAMPING, dtSec)
      const m6 = stepSpring(springTx, targetTx, POS_STIFFNESS, POS_DAMPING, dtSec)
      const m7 = stepSpring(springTy, targetTy, POS_STIFFNESS, POS_DAMPING, dtSec)
      const m8 = stepSpring(springEngage, targetEngage, LOOK_STIFFNESS, LOOK_DAMPING, dtSec)

      applyFrame()

      if (blinking || m1 || m2 || m3 || m4 || m5 || m6 || m7 || m8) {
        rafId = window.requestAnimationFrame(tick)
      } else {
        rafId = 0
        lastTs = 0
        if (
          targetLookX === 0 &&
          targetLookY === 0 &&
          targetGazeX === 0 &&
          targetGazeY === 0 &&
          targetConverge === 0 &&
          targetTx === 0 &&
          targetTy === 0 &&
          targetEngage === 0 &&
          currentBlink === 0
        ) {
          clearIdleTransforms()
        }
      }
    }

    const ensureLoop = () => {
      if (disposed || !isHeroInView || document.hidden || !pointerQuery.matches) return
      if (!rafId) {
        lastTs = 0
        rafId = window.requestAnimationFrame(tick)
      }
    }

    const recenter = () => {
      targetLookX = 0
      targetLookY = 0
      targetGazeX = 0
      targetGazeY = 0
      targetConverge = 0
      targetTx = 0
      targetTy = 0
      targetEngage = 0
      ensureLoop()
    }

    const handlePointerMove = (event: PointerEvent) => {
      if (!isHeroInView || !pointerQuery.matches) return
      const anchor = anchorRef.current
      if (!anchor) return
      const box = anchor.getBoundingClientRect()
      const cx = box.left + box.width * 0.506
      const cyHead = box.top + box.height * 0.50
      const cyEyes = box.top + box.height * 0.572
      const dx = event.clientX - cx
      const dyHead = event.clientY - cyHead
      const dyEyes = event.clientY - cyEyes

      // Exact optical eye gaze toward cursor (nonlinear smooth saturation so nearby moves feel dead-accurate!)
      const eyeRefX = Math.max(box.width * 0.56, window.innerWidth * 0.24)
      const eyeRefY = Math.max(box.height * 0.42, window.innerHeight * 0.26)
      targetGazeX = Math.tanh(dx / eyeRefX) * 1.05
      targetGazeY = Math.tanh(dyEyes / eyeRefY) * 1.05
      targetGazeX = Math.max(-1, Math.min(1, targetGazeX))
      targetGazeY = Math.max(-1, Math.min(1, targetGazeY))

      // Ultra-subtle natural binocular convergence only right over the nose bridge
      // (resting portrait already includes natural front-facing convergence)
      const eyeDist = Math.hypot(dx, dyEyes)
      const convRadius = box.width * 0.14
      targetConverge = eyeDist < convRadius ? Math.pow(1 - eyeDist / convRadius, 1.5) : 0

      // Smooth full-hero volumetric 3D head turn following right behind the eyes
      const headRefX = Math.max(box.width * 0.85, window.innerWidth * 0.42)
      const headRefY = Math.max(box.height * 0.85, window.innerHeight * 0.44)
      targetLookX = Math.max(-1, Math.min(1, dx / headRefX))
      targetLookY = Math.max(-1, Math.min(1, dyEyes / headRefY))

      // Classic playful proximity magnetic drag when moving close to the portrait
      const reachX = box.width / 2 + 150
      const reachY = box.height / 2 + 150
      if (Math.abs(dx) < reachX && Math.abs(dyHead) < reachY) {
        targetTx = dx / 4.2
        targetTy = dyHead / 4.4
        targetEngage = 1
      } else {
        targetTx = 0
        targetTy = 0
        targetEngage = 0
      }

      ensureLoop()
    }

    const handleResize = () => {
      syncCanvasSize()
      renderWebGL()
    }

    const attach = () => {
      if (listenersAttached || !pointerQuery.matches) return
      listenersAttached = true
      window.addEventListener('pointermove', handlePointerMove, { passive: true })
      window.addEventListener('resize', handleResize, { passive: true })
      window.addEventListener('blur', recenter)
      document.documentElement.addEventListener('pointerleave', recenter)
      scheduleNextBlink()
    }

    const detach = () => {
      clearBlinkTimer()
      blinkStartMs = -1
      currentBlink = 0
      if (rafId) {
        window.cancelAnimationFrame(rafId)
        rafId = 0
      }
      lastTs = 0
      if (!listenersAttached) return
      listenersAttached = false
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('blur', recenter)
      document.documentElement.removeEventListener('pointerleave', recenter)
    }

    const handleVisibilityChange = () => {
      if (document.hidden) {
        clearBlinkTimer()
        blinkStartMs = -1
        currentBlink = 0
        if (rafId) {
          window.cancelAnimationFrame(rafId)
          rafId = 0
        }
        lastTs = 0
        targetLookX = 0
        targetLookY = 0
        targetGazeX = 0
        targetGazeY = 0
        targetConverge = 0
        targetTx = 0
        targetTy = 0
        targetEngage = 0
      } else if (isHeroInView && pointerQuery.matches) {
        scheduleNextBlink()
        ensureLoop()
      }
    }

    const handlePreferenceChange = () => {
      if (!pointerQuery.matches) {
        detach()
        resetImmediate()
      } else if (isHeroInView) {
        attach()
      }
    }

    const initWebGL = () => {
      if (!pointerQuery.matches) return
      const ctx = canvas.getContext('webgl', {
        alpha: true,
        premultipliedAlpha: true,
        antialias: true,
        depth: false,
        stencil: false,
        powerPreference: 'high-performance',
      })
      if (!ctx) return

      const vs = compileShader(ctx, ctx.VERTEX_SHADER, VERTEX_SHADER)
      const fs = compileShader(ctx, ctx.FRAGMENT_SHADER, FRAGMENT_SHADER)
      if (!vs || !fs) {
        if (vs) ctx.deleteShader(vs)
        if (fs) ctx.deleteShader(fs)
        return
      }

      const prog = ctx.createProgram()
      if (!prog) return
      ctx.attachShader(prog, vs)
      ctx.attachShader(prog, fs)
      ctx.linkProgram(prog)
      ctx.deleteShader(vs)
      ctx.deleteShader(fs)
      if (!ctx.getProgramParameter(prog, ctx.LINK_STATUS)) {
        ctx.deleteProgram(prog)
        return
      }

      const buf = ctx.createBuffer()
      if (!buf) {
        ctx.deleteProgram(prog)
        return
      }
      ctx.bindBuffer(ctx.ARRAY_BUFFER, buf)
      ctx.bufferData(ctx.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), ctx.STATIC_DRAW)

      const aPos = ctx.getAttribLocation(prog, 'aPos')
      ctx.enableVertexAttribArray(aPos)
      ctx.vertexAttribPointer(aPos, 2, ctx.FLOAT, false, 0, 0)

      ctx.useProgram(prog)
      ctx.uniform1i(ctx.getUniformLocation(prog, 'uColor'), 0)
      ctx.uniform1i(ctx.getUniformLocation(prog, 'uDepth'), 1)
      ctx.uniform1i(ctx.getUniformLocation(prog, 'uSclera'), 2)
      ctx.uniform1i(ctx.getUniformLocation(prog, 'uRig'), 3)
      ctx.uniform1i(ctx.getUniformLocation(prog, 'uEyelid'), 4)
      ctx.uniform1f(ctx.getUniformLocation(prog, 'uPad'), UV_PAD)
      ctx.disable(ctx.DEPTH_TEST)
      ctx.enable(ctx.BLEND)
      ctx.blendFunc(ctx.ONE, ctx.ONE_MINUS_SRC_ALPHA)

      gl = ctx
      program = prog
      quadBuf = buf
      uLookLoc = ctx.getUniformLocation(prog, 'uLook')
      uGazeLoc = ctx.getUniformLocation(prog, 'uGaze')
      uConvergeLoc = ctx.getUniformLocation(prog, 'uConverge')
      uBlinkLoc = ctx.getUniformLocation(prog, 'uBlink')
      uEngageLoc = ctx.getUniformLocation(prog, 'uEngage')
      uTexelLoc = ctx.getUniformLocation(prog, 'uTexel')
      uHasEyeRigLoc = ctx.getUniformLocation(prog, 'uHasEyeRig')

      const loadImg = (src: string) =>
        new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new Image()
          img.decoding = 'async'
          img.onload = () => resolve(img)
          img.onerror = reject
          img.src = src
        })

      void Promise.all([loadImg(HERO_PORTRAIT.src), loadImg(DEPTH_MAP_SRC)])
        .then(([colImg, depImg]) => {
          if (disposed || !gl || !program) return
          gl.activeTexture(gl.TEXTURE0)
          colorTex = createTexture(gl, colImg, true)
          gl.activeTexture(gl.TEXTURE1)
          depthTex = createTexture(gl, depImg, false)
          if (!colorTex || !depthTex) return

          gl.useProgram(program)
          gl.uniform2f(
            uTexelLoc,
            1 / Math.max(1, depImg.naturalWidth),
            1 / Math.max(1, depImg.naturalHeight),
          )
          syncCanvasSize()
          webglActive = true
          renderWebGL()
          setGlReady(true)

          // Load compact eye-gaze, muscle rig & seamless eyelid skin textures (~74 KB total) progressively
          return Promise.all([
            loadImg(SCLERA_MAP_SRC),
            loadImg(RIG_MAP_SRC),
            loadImg(EYELID_MAP_SRC),
          ])
            .then(([sclImg, rigImg, lidImg]) => {
              if (disposed || !gl || !program) return
              gl.activeTexture(gl.TEXTURE2)
              scleraTex = createTexture(gl, sclImg, false)
              gl.activeTexture(gl.TEXTURE3)
              rigTex = createTexture(gl, rigImg, false)
              gl.activeTexture(gl.TEXTURE4)
              eyelidTex = createTexture(gl, lidImg, false)
              if (scleraTex && rigTex && eyelidTex) {
                hasEyeRig = true
                renderWebGL()
                scheduleNextBlink()
              }
            })
            .catch(() => {
              // Keep 2.5D head depth running cleanly even if eye rig assets fail
            })
        })
        .catch(() => {
          // Gracefully keep original crisp <img> visible
        })
    }

    const handleContextLost = (event: Event) => {
      event.preventDefault()
      clearBlinkTimer()
      webglActive = false
      hasEyeRig = false
      setGlReady(false)
    }

    canvas.addEventListener('webglcontextlost', handleContextLost)
    initWebGL()

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          isHeroInView = entry.isIntersecting
          if (isHeroInView && pointerQuery.matches) {
            attach()
            syncCanvasSize()
            renderWebGL()
          } else {
            detach()
            targetLookX = 0
            targetLookY = 0
            targetGazeX = 0
            targetGazeY = 0
            targetConverge = 0
            targetTx = 0
            targetTy = 0
            targetEngage = 0
          }
        }
      },
      { threshold: 0 },
    )

    const resizeObserver = new ResizeObserver(() => {
      syncCanvasSize()
      renderWebGL()
    })
    if (anchorRef.current) resizeObserver.observe(anchorRef.current)

    observer.observe(hero)
    pointerQuery.addEventListener('change', handlePreferenceChange)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      disposed = true
      clearBlinkTimer()
      observer.disconnect()
      resizeObserver.disconnect()
      detach()
      canvas.removeEventListener('webglcontextlost', handleContextLost)
      pointerQuery.removeEventListener('change', handlePreferenceChange)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      if (gl) {
        if (colorTex) gl.deleteTexture(colorTex)
        if (depthTex) gl.deleteTexture(depthTex)
        if (scleraTex) gl.deleteTexture(scleraTex)
        if (rigTex) gl.deleteTexture(rigTex)
        if (eyelidTex) gl.deleteTexture(eyelidTex)
        if (quadBuf) gl.deleteBuffer(quadBuf)
        if (program) gl.deleteProgram(program)
      }
    }
  }, [heroRef, anchorRef, moverRef, headlineDepthRef])

  return (
    <div className={`portrait-stage ${glReady ? 'is-webgl' : ''}`}>
      <img
        className="portrait-fallback-img"
        src={HERO_PORTRAIT.src}
        alt={HERO_PORTRAIT.alt}
        width={HERO_PORTRAIT.width}
        height={HERO_PORTRAIT.height}
        fetchPriority="high"
        draggable={false}
      />
      <canvas
        ref={canvasRef}
        className="portrait-webgl-canvas"
        aria-hidden="true"
      />
    </div>
  )
}
