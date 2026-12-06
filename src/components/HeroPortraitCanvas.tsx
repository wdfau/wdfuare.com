import { useEffect, useRef, useState, type RefObject } from 'react'
import { HERO_PORTRAIT } from '../data/portfolio'
import { FINE_MOTION_QUERY, stepSpring } from '../utils/motion'

const DEPTH_MAP_SRC = './images/portrait-depth.png'
const SCLERA_MAP_SRC = './images/portrait-sclera.png'
const RIG_MAP_SRC = './images/portrait-rig.png'
const EYELID_MAP_SRC = './images/portrait-eyelid.png'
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

float evalQuad(vec3 p, float u) {
  return (p.x * u + p.y) * u + p.z;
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
  vec3 pTop,
  vec3 pBot,
  vec2 restCenter,
  float rad,
  float pupilRatio,
  vec2 catchOff,
  vec3 irisLowCol,
  vec3 irisMidCol,
  vec2 gazeShiftPx,
  float gazeUp,
  float gazeDown,
  float blinkAmt,
  float eyeActive
) {
  float uRaw = (px.x - midPx) / halfPx;
  // uOutIn: -1 = outer eye corner / wing, +1 = inner nose corner (canthus)
  float uOutIn = isLeft ? uRaw : -uRaw;
  float wingExtL = isLeft ? 1.62 : 1.24;
  float wingExtR = isLeft ? 1.24 : 1.62;
  float yn = px.y / IMG_SIZE.y;
  if (uRaw < -wingExtL || uRaw > wingExtR || yn < 0.532 || yn > 0.626) {
    return baseColor;
  }

  float cUp = clamp(blinkAmt + gazeDown * 0.24 - gazeUp * 0.04, 0.0, 1.0);
  float cLow = clamp(blinkAmt, 0.0, 1.0);

  float uWing = clamp(uRaw, -1.04, 1.04);
  float centerBell = clamp(1.0 - uRaw * uRaw, 0.0, 1.0);
  float ytWing = evalQuad(pTop, uWing);
  float ybWing = evalQuad(pBot, uWing);

  // Subtle vertical balance on viewer's left eye (whose open peak sits ~3.1px higher) for symmetrical droop/blink
  if (isLeft) {
    ytWing += 3.2 * centerBell * smoothstep(0.02, 0.22, cUp);
  }

  // Real anatomy: upper lid drops ~81%, lower lid rises ~19% to meet along a graceful relaxed almond curve
  float meetFrac = 0.78 + 0.055 * centerBell;
  float yMeet = mix(ytWing, ybWing, meetFrac);
  float outerTail = 1.0 - smoothstep(-1.16, -0.78, uOutIn);
  float yUp = mix(ytWing, yMeet, cUp) - 1.4 * outerTail * (0.35 + 0.65 * blinkAmt);
  float yLow = mix(ybWing, yMeet, cLow);

  vec3 col = baseColor;

  // A. Procedural Pixar eyeball + iris inside exact anti-aliased aperture
  float eyeAp = scleraTex.a;
  if (eyeAp > 0.004 && eyeActive > 0.001) {
    vec2 ic = restCenter + gazeShiftPx;
    vec2 d = px - ic;
    float rn = length(d) / rad;

    // Vertical gradient matched to portrait.webp warm caramel-amber lower iris & deep espresso top
    float tVert = clamp((d.y / rad) * 0.5 + 0.5, 0.0, 1.0);
    vec3 irisCol = mix(irisMidCol, irisLowCol, smoothstep(0.08, 0.92, tVert));

    // Subtle warm subsurface amber ring near lower half of iris
    float ringBand = exp(-sq((rn - 0.72) / 0.13));
    irisCol += vec3(0.095, 0.052, 0.018) * smoothstep(0.28, 0.88, tVert) * ringBand;

    // Subtle radial iris fibers for close-up realism
    float ang = atan(d.y, d.x + 0.0001);
    float fibers = 0.94 + 0.06 * sin(ang * 18.0 + sin(ang * 7.0) * 1.4);
    irisCol *= mix(1.0, fibers, smoothstep(0.50, 0.78, rn) * (1.0 - smoothstep(0.80, 0.94, rn)));

    // Dark crisp charcoal limbal outer ring
    float limbal = smoothstep(0.81, 0.95, rn);
    irisCol *= (1.0 - 0.80 * limbal);

    // Deep velvety black pupil core
    float pupilMask = 1.0 - smoothstep(pupilRatio - 0.05, pupilRatio + 0.04, rn);
    irisCol = mix(irisCol, vec3(0.016, 0.011, 0.010), pupilMask);

    // Wet curved-cornea white specular catchlight (glides slightly ahead of iris!)
    vec2 clPos = ic + (catchOff + vec2(uGaze.x * 0.085, uGaze.y * 0.055)) * rad;
    vec2 clDelta = (px - clPos) / vec2(5.9, 4.4);
    float clMask = 1.0 - smoothstep(0.68, 1.04, length(clDelta));
    irisCol = mix(irisCol, vec3(0.98, 0.985, 1.0), clMask);

    // Tiny crisp opposite secondary bounce reflection in lower-left iris
    vec2 cl2Pos = ic + vec2(-0.32 + uGaze.x * 0.05, 0.42 + uGaze.y * 0.04) * rad;
    float cl2Mask = (1.0 - smoothstep(1.2, 2.5, length(px - cl2Pos))) * 0.18;
    irisCol += vec3(0.82, 0.90, 1.0) * cl2Mask;

    float irisAlpha = 1.0 - smoothstep(0.95, 1.03, rn);

    // Real pixel-distance ambient occlusion cast onto eyeball & sclera directly below the moving lash
    float distBelowUp = px.y - yUp;
    float irisAO = mix(0.34, 1.0, smoothstep(0.0, 12.5, distBelowUp));
    float scleraAO = mix(0.58, 1.0, smoothstep(0.0, 10.0, distBelowUp));
    float lowAO = mix(0.84, 1.0, smoothstep(0.0, 4.5, yLow - px.y));

    vec3 eyeball = mix(scleraTex.rgb * scleraAO * lowAO, irisCol * irisAO * lowAO, irisAlpha);
    col = mix(col, eyeball, eyeAp * eyeActive);
  }

  // B. Seamless 3D spherical-dome upper eyelid, rising lower lid, & single moving tapered lash
  // Completely erases the static open upper lash bar whenever drooping or blinking (zero double-lash!)
  float lidCover = eyelidTex.a;
  if (lidCover <= 0.004 || (cUp <= 0.008 && cLow <= 0.008)) {
    return col;
  }

  float eraseAmt = smoothstep(0.012, 0.095, cUp);

  // Subtle downward physical skin-stretch as the upper eyelid glides across the globe
  float stretchY = cUp * 4.2 * centerBell * smoothstep(ytWing - 15.0, max(yUp, ytWing - 14.0), px.y);
  vec2 stretchUv = clamp(vec2(eyeRoiUv.x, eyeRoiUv.y + stretchY / ROI_PX_SIZE.y), 0.002, 0.998);
  vec3 skinBase = texture2D(uEyelid, stretchUv).rgb;

  // 3D spherical eyeball-dome shading (corneal bulge glides subtly with horizontal gaze!)
  float domeTop = ytWing - 15.0;
  float domeSpan = max(yUp - domeTop, 8.0);
  float syDome = clamp(((px.y - domeTop) / domeSpan) * 2.0 - 1.0, -1.2, 1.2);
  float sxDome = clamp(uRaw - uGaze.x * 0.22, -1.25, 1.25);

  float nx = sxDome * 0.58;
  float ny = syDome * 0.68;
  float nz = sqrt(max(0.22, 1.0 - 0.32 * (nx * nx + ny * ny)));
  vec3 nLid = normalize(vec3(nx, ny, nz));
  vec3 lLid = normalize(vec3(0.26 + uLook.x * 0.28, -0.42 - uLook.y * 0.22, 0.868));
  float ndotl = max(dot(nLid, lLid), 0.0);

  float domeAmt = smoothstep(0.06, 0.58, cUp) * clamp(centerBell * 1.35, 0.0, 1.0);
  float domeShade = 1.0 + domeAmt * ((ndotl - 0.72) * 0.50);
  float cornerAO = 1.0 - domeAmt * 0.13 * smoothstep(0.55, 1.05, abs(uRaw));

  // Soft satin Cycles skin specular over corneal bulge
  vec3 hLid = normalize(lLid + vec3(0.0, 0.0, 1.0));
  float domeSpec = pow(max(dot(nLid, hLid), 0.0), 15.0) * 0.068 * domeAmt;

  // Restrained warm peach-amber subsurface scattering (SSS) through thin stretched eyelid skin
  float sssBand = exp(-sq((syDome - 0.38) / 0.48)) * centerBell * domeAmt;
  vec3 sssCol = isLeft ? vec3(0.048, 0.015, 0.007) : vec3(0.054, 0.017, 0.008);

  // Delicate natural double-eyelid crease fold (warm muted terracotta-umber, never harsh black!)
  float yCrease = ytWing - 6.6 + cUp * 4.4 + 2.6 * (uRaw * uRaw);
  float dCrease = px.y - yCrease;
  float creaseFadeX = pow(clamp(1.0 - sq(uRaw / 0.94), 0.0, 1.0), 1.45);
  float creaseStrength = smoothstep(0.10, 0.45, cUp) * (1.0 - 0.28 * blinkAmt) * creaseFadeX;
  float creaseAboveLash = smoothstep(5.5, 11.5, yUp - px.y);
  float creaseGroove = exp(-sq(dCrease / 2.3)) * creaseStrength * creaseAboveLash;
  float creaseRidge = exp(-sq((dCrease + 3.1) / 2.6)) * creaseStrength * creaseAboveLash * 0.034;

  // Subtle physical eyelid-thickness rim highlight tucked just above the lash root
  float lipHi = exp(-sq((yUp - px.y - 5.8) / 1.9)) * (0.040 * smoothstep(0.12, 0.52, cUp) * centerBell);

  // Continuous cool lavender-blue glass lens sheen across outer third of lens
  float lensU = 1.0 - smoothstep(-1.08, -0.22, uOutIn);
  vec3 lensTint = isLeft ? vec3(0.036, 0.046, 0.076) : vec3(0.024, 0.030, 0.050);
  vec3 lensGlaze = lensTint * (lensU * domeAmt * 0.52);

  vec3 upperSkin = skinBase * (domeShade * cornerAO);
  upperSkin = mix(upperSkin, upperSkin * vec3(0.75, 0.65, 0.60), creaseGroove * 0.60);
  upperSkin += sssCol * sssBand;
  upperSkin += vec3(1.0, 0.94, 0.90) * (domeSpec + creaseRidge + lipHi);
  upperSkin += lensGlaze;
  upperSkin = clamp(upperSkin, 0.0, 1.0);

  // Seamless upper lid overlay (covers aperture + erases static old upper lash & winged tip)
  float aboveUpEdge = 1.0 - smoothstep(yUp - 0.9, yUp + 0.8, px.y);
  float wingErase = (1.0 - smoothstep(-1.16, -0.96, uOutIn)) * (1.0 - smoothstep(ybWing + 3.0, ybWing + 6.0, px.y));
  float upSkinMask = lidCover * max(aboveUpEdge, wingErase) * eraseAmt;
  col = mix(col, upperSkin, upSkinMask);

  // Subtle rising lower eyelid cushion (warm aegyo-sal catchlight + clean merge at yMeet)
  if (cLow > 0.01) {
    float lowFade = smoothstep(0.01, 0.18, cLow);
    float belowLowEdge = smoothstep(yLow - 0.8, yLow + 0.9, px.y);
    float lowPillowHi = exp(-sq((px.y - yLow - 5.2) / 3.2)) * centerBell * cLow * 0.042;
    vec3 lowSkin = clamp(eyelidTex.rgb + vec3(1.0, 0.93, 0.88) * lowPillowHi, 0.0, 1.0);
    float insideLowerBand = 1.0 - smoothstep(ybWing - 1.0, ybWing + 8.0, px.y);
    float lowMask = lidCover * belowLowEdge * lowFade * insideLowerBand;
    col = mix(col, lowSkin, lowMask);

    float lowRimT = (1.5 + 0.75 * centerBell) * (1.0 - 0.58 * blinkAmt);
    float lowRimX = smoothstep(-1.02, -0.78, uOutIn) * (1.0 - smoothstep(0.80, 1.02, uOutIn));
    float lowRimM =
      smoothstep(yLow - 0.8, yLow + 0.3, px.y) *
      (1.0 - smoothstep(yLow + lowRimT - 0.5, yLow + lowRimT + 1.1, px.y)) *
      lowRimX * lidCover * smoothstep(0.02, 0.20, cLow) * 0.68;
    col = mix(col, vec3(0.095, 0.058, 0.048), lowRimM);
  }

  // Single plush, organically tapered Pixar sculpted dark-espresso upper lash line
  float taperOuter = smoothstep(-1.16, -0.74, uOutIn);
  float taperInner = 1.0 - smoothstep(0.76, 1.04, uOutIn);
  float lashEnv = taperOuter * taperInner;
  float outerFullness = exp(-sq((uOutIn + 0.30) / 0.62));
  float baseThick = 1.9 + (3.4 + 1.45 * outerFullness) * pow(max(lashEnv, 0.0001), 0.72);
  float lashThickPx = baseThick * (1.0 - 0.25 * blinkAmt);

  float lashCore =
    smoothstep(yUp - lashThickPx - 0.9, yUp - lashThickPx + 0.8, px.y) *
    (1.0 - smoothstep(yUp - 0.5, yUp + 1.0, px.y)) *
    lashEnv;
  float lashRootSoft =
    smoothstep(yUp - lashThickPx - 2.6, yUp - lashThickPx - 0.1, px.y) *
    (1.0 - smoothstep(yUp - lashThickPx + 0.6, yUp - lashThickPx + 1.8, px.y)) *
    lashEnv * 0.38;
  float closedShadow =
    exp(-sq((px.y - yUp - 2.6) / 2.7)) *
    smoothstep(yUp - 0.4, yUp + 1.2, px.y) *
    lashEnv * smoothstep(0.62, 1.0, blinkAmt) * 0.32;

  // Strictly lock moving lash inside clear lenses (lidCover already excludes rigid black glasses frame)
  float lashGate = clamp(lidCover * 2.4, 0.0, 1.0) * eraseAmt;
  col = mix(col, col * vec3(0.50, 0.38, 0.33), closedShadow * lashGate);
  col = mix(col, vec3(0.16, 0.092, 0.072), lashRootSoft * lashGate);
  float lashSheen = exp(-sq((px.y - (yUp - lashThickPx * 0.62)) / 1.1)) * centerBell;
  vec3 lashCol = vec3(0.026, 0.017, 0.014) + vec3(0.048, 0.030, 0.024) * lashSheen;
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
  const float REF_DEPTH = 0.50;
  vec2 maxShift = vec2(uLook.x * 0.080, -uLook.y * 0.058);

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

  if (inRoi) {
    vec3 rig = texture2D(uRig, roiUv).rgb;
    float browMask = rig.r;
    float lowerMask = rig.b;

    // Independent asymmetric eyebrow reaction (leading brow arches slightly higher in curiosity!)
    float isRightSide = step(0.508, finalUv.x);
    float sideSign = isRightSide * 2.0 - 1.0; // -1 left brow, +1 right brow
    float browLiftPx = gazeUp * 6.0 - gazeDown * 2.8 + uGaze.x * sideSign * 2.1 - uBlink * 1.4;
    float browShiftXPx = uGaze.x * 2.8;

    // Lower eyelid & outer eye-corner muscle lift (subtle Duchenne smile-squint & lateral follow)
    float lowerLiftPx = uEngage * 1.8 + abs(uGaze.x) * 1.3 + gazeUp * 0.9 + uBlink * 1.8;
    float lowerShiftXPx = uGaze.x * 2.1;

    // Subtle upper-lid crease lift right above aperture when looking up (strictly guarded below rigid black glasses rim!)
    vec2 pxCoord = vec2(finalUv.x * IMG_SIZE.x, (1.0 - finalUv.y) * IMG_SIZE.y);
    float belowTopRim = smoothstep(486.0, 498.0, pxCoord.y);
    float uLidL = exp(-0.5 * (sq((pxCoord.x - 274.0) / 48.0) + sq((pxCoord.y - 506.0) / 9.5)));
    float uLidR = exp(-0.5 * (sq((pxCoord.x - 522.0) / 46.0) + sq((pxCoord.y - 506.0) / 9.5)));
    float upperCreaseLiftPx =
      clamp(uLidL + uLidR, 0.0, 1.0) * belowTopRim * (gazeUp * 2.2 - gazeDown * 1.1 - uBlink * 1.4);

    vec2 muscleShiftPx = vec2(
      browMask * browShiftXPx + lowerMask * lowerShiftXPx,
      browMask * browLiftPx + lowerMask * lowerLiftPx + upperCreaseLiftPx
    );
    // Subtract shift in bottom-up UV so +Y lifts features upward on screen
    sampleUv -= muscleShiftPx / IMG_SIZE;
  }

  vec4 tex = sampleColorSafe(sampleUv);
  float alpha = tex.a;
  if (alpha < 0.004) {
    discard;
  }
  vec3 color = clamp(tex.rgb / max(alpha, 0.004), 0.0, 1.0);

  // 3. Real-time Pixar eye-gaze & seamless 3D spherical-dome eyelid/lash compositing
  if (inRoi) {
    vec2 eyeRoiUv = (sampleUv - ROI_MIN) / ROI_SIZE;
    if (eyeRoiUv.x > 0.0 && eyeRoiUv.x < 1.0 && eyeRoiUv.y > 0.0 && eyeRoiUv.y < 1.0) {
      vec4 scleraTex = texture2D(uSclera, eyeRoiUv);
      vec4 eyelidTex = texture2D(uEyelid, eyeRoiUv);
      if (scleraTex.a > 0.004 || eyelidTex.a > 0.004) {
        float eyeActive = smoothstep(0.0, 0.055, length(uGaze) + uBlink * 2.0 + uConverge * 0.5);
        if (eyeActive > 0.001) {
          vec2 px = vec2(sampleUv.x * IMG_SIZE.x, (1.0 - sampleUv.y) * IMG_SIZE.y);
          if (sampleUv.x < 0.508) {
            // Left eye (viewer's left) — subtle binocular inward convergence (+x) when cursor is right on nose
            vec2 gShiftL = vec2(uGaze.x * 15.8 + uConverge * 2.1, uGaze.y * 8.2);
            color = renderEyeAndLids(
              color,
              px,
              eyeRoiUv,
              scleraTex,
              eyelidTex,
              true,
              270.00,
              65.00,
              vec3(29.8149, -1.6173, 513.4014),
              vec3(-24.2403, 6.9470, 560.6852),
              vec2(286.82, 526.76),
              29.72,
              0.56,
              vec2(0.49, -0.10),
              vec3(0.285, 0.152, 0.080),
              vec3(0.095, 0.052, 0.036),
              gShiftL,
              gazeUp,
              gazeDown,
              uBlink,
              eyeActive
            );
          } else {
            // Right eye (viewer's right) — subtle binocular inward convergence (-x)
            vec2 gShiftR = vec2(uGaze.x * 15.8 - uConverge * 2.1, uGaze.y * 8.2);
            color = renderEyeAndLids(
              color,
              px,
              eyeRoiUv,
              scleraTex,
              eyelidTex,
              false,
              525.50,
              57.50,
              vec3(15.4975, -4.9608, 516.5463),
              vec3(-30.7207, 6.6384, 561.1989),
              vec2(516.90, 524.31),
              30.62,
              0.55,
              vec2(0.50, -0.11),
              vec3(0.325, 0.170, 0.078),
              vec3(0.118, 0.060, 0.036),
              gShiftR,
              gazeUp,
              gazeDown,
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
    const BLINK_CLOSE_MS = 74
    const BLINK_HOLD_MS = 20
    const BLINK_OPEN_MS = 138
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
          currentBlink = t * t * (3 - 2 * t)
          blinking = true
        } else if (elapsed < BLINK_CLOSE_MS + BLINK_HOLD_MS) {
          currentBlink = 1
          blinking = true
        } else {
          const t = (elapsed - BLINK_CLOSE_MS - BLINK_HOLD_MS) / BLINK_OPEN_MS
          currentBlink = Math.pow(1 - t, 2.15)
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

      // Subtle natural binocular convergence when hovering right between his glasses/nose bridge
      const eyeDist = Math.hypot(dx, dyEyes)
      const convRadius = box.width * 0.22
      targetConverge = eyeDist < convRadius ? Math.pow(1 - eyeDist / convRadius, 1.4) : 0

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
