/* Pure WebGL1 Physically Accurate View Camera Renderer
 * Zero external dependencies. Renders:
 *  - World-ray accurate sky / studio cyclorama backdrop
 *  - Procedural architectural & studio materials (ashlar stone, glazing, pavers,
 *    gallery marble, real ray-traced mirror reflection, studio grid, framed prints)
 *  - Exact lens Image Circle (cos^4 optical falloff + mechanical barrel cutoff)
 *  - Optional exact 3D Scheimpflug Focus Plane intersection highlight
 */
(function (global) {
  'use strict';

  var OPTICS_GLSL = [
    'uniform vec2 u_resolution;',
    'uniform vec2 u_filmSize;',
    'uniform vec3 u_filmOffset;',
    'uniform vec3 u_lensBackAxis;',
    'uniform float u_maxFieldAngle;',
    'uniform float u_invert;',
    'uniform float u_enableVignette;',
    '',
    'float computeImageCircleFactor() {',
    '  if (u_enableVignette < 0.5) return 1.0;',
    '  vec2 ndc = (gl_FragCoord.xy / u_resolution) * 2.0 - 1.0;',
    '  float uPrint = u_invert * ndc.x * (u_filmSize.x * 0.5);',
    '  float vPrint = u_invert * ndc.y * (u_filmSize.y * 0.5);',
    '  float uPhys = -uPrint;',
    '  float vPhys = -vPrint;',
    '  vec3 rayToFilm = normalize(vec3(u_filmOffset.x + uPhys, u_filmOffset.y + vPhys, u_filmOffset.z));',
    '  float cosG = clamp(dot(rayToFilm, u_lensBackAxis), -1.0, 1.0);',
    '  float gamma = acos(cosG);',
    '  // Natural optical cos^4 illumination falloff (gently balanced for display)',
    '  float c2 = cosG * cosG;',
    '  float natFalloff = mix(1.0, c2 * c2, 0.55);',
    '  // Mechanical image-circle barrel cutoff at u_maxFieldAngle',
    '  float edgeSoft = 0.036;',
    '  float cutoff = 1.0 - smoothstep(u_maxFieldAngle - edgeSoft, u_maxFieldAngle + edgeSoft * 0.55, gamma);',
    '  return natFalloff * cutoff;',
    '}'
  ].join('\n');

  // --- Sky / Backdrop Shader (uses exact world ray per pixel so horizon tracks all movements) ---
  var SKY_VS = [
    'attribute vec2 a_pos;',
    'void main() {',
    '  gl_Position = vec4(a_pos, 0.9999, 1.0);',
    '}'
  ].join('\n');

  var SKY_FS = [
    'precision highp float;',
    OPTICS_GLSL,
    'uniform mat3 u_filmToWorld;',
    'uniform vec3 u_skyZenith;',
    'uniform vec3 u_skyHorizon;',
    'uniform vec3 u_skyGround;',
    'uniform vec3 u_sunDir;',
    'uniform float u_isIndoor;',
    '',
    'void main() {',
    '  vec2 ndc = (gl_FragCoord.xy / u_resolution) * 2.0 - 1.0;',
    '  float uPrint = u_invert * ndc.x * (u_filmSize.x * 0.5);',
    '  float vPrint = u_invert * ndc.y * (u_filmSize.y * 0.5);',
    '  // Forward ray from lens into scene is opposite to lens->film vector',
    '  vec3 rayFilm = normalize(vec3(-(u_filmOffset.x - uPrint), -(u_filmOffset.y - vPrint), -u_filmOffset.z));',
    '  vec3 rayWorld = normalize(u_filmToWorld * rayFilm);',
    '',
    '  float h = rayWorld.y;',
    '  vec3 col;',
    '  if (h >= 0.0) {',
    '    float t = pow(clamp(h, 0.0, 1.0), 0.55);',
    '    col = mix(u_skyHorizon, u_skyZenith, t);',
    '    if (u_isIndoor < 0.5) {',
    '      float sunDot = max(dot(rayWorld, normalize(u_sunDir)), 0.0);',
    '      col += vec3(1.0, 0.94, 0.82) * pow(sunDot, 36.0) * 0.35;',
    '      col += vec3(1.0, 0.96, 0.88) * pow(sunDot, 6.0) * 0.08;',
    '    }',
    '  } else {',
    '    float t = clamp(-h * 4.0, 0.0, 1.0);',
    '    col = mix(u_skyHorizon * 0.88, u_skyGround, t);',
    '  }',
    '',
    '  float vig = computeImageCircleFactor();',
    '  col *= vig;',
    '  gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n');

  // --- Main 3D Scene Shader ---
  var SCENE_VS = [
    'attribute vec3 a_pos;',
    'attribute vec3 a_norm;',
    'attribute vec3 a_color;',
    'attribute vec2 a_uv;',
    'attribute float a_matId;',
    '',
    'uniform mat4 u_view;',
    'uniform mat4 u_proj;',
    '',
    'varying vec3 v_worldPos;',
    'varying vec3 v_normal;',
    'varying vec3 v_color;',
    'varying vec2 v_uv;',
    'varying float v_matId;',
    '',
    'void main() {',
    '  v_worldPos = a_pos;',
    '  v_normal = a_norm;',
    '  v_color = a_color;',
    '  v_uv = a_uv;',
    '  v_matId = a_matId;',
    '  gl_Position = u_proj * u_view * vec4(a_pos, 1.0);',
    '}'
  ].join('\n');

  var SCENE_FS = [
    'precision highp float;',
    OPTICS_GLSL,
    'uniform vec3 u_eyePos;',
    'uniform vec3 u_rearPos;',
    'uniform vec3 u_cameraBasePos;',
    'uniform vec3 u_frontRight;',
    'uniform vec3 u_frontUp;',
    'uniform vec3 u_frontFwd;',
    'uniform vec3 u_rearRight;',
    'uniform vec3 u_rearUp;',
    'uniform vec3 u_rearFwd;',
    'uniform float u_isPortrait;',
    'uniform vec3 u_sunDir;',
    'uniform vec3 u_sunColor;',
    'uniform vec3 u_ambSky;',
    'uniform vec3 u_ambGround;',
    'uniform vec3 u_fogColor;',
    'uniform float u_fogDensity;',
    'uniform float u_showScheimpflug;',
    'uniform vec3 u_scheimNormal;',
    'uniform float u_scheimD;',
    'uniform float u_scheimBandWidth;',
    'uniform vec3 u_scheimRawNormal;',
    'uniform vec3 u_scheimFilmNormal;',
    'uniform float u_scheimRhs;',
    'uniform float u_scheimEpsF;',
    '',
    'varying vec3 v_worldPos;',
    'varying vec3 v_normal;',
    'varying vec3 v_color;',
    'varying vec2 v_uv;',
    'varying float v_matId;',
    '',
    'float hash21(vec2 p) {',
    '  p = fract(p * vec2(123.34, 456.21));',
    '  p += dot(p, p + 45.32);',
    '  return fract(p.x * p.y);',
    '}',
    '',
    '// Exact 3D ray-sphere intersection (returns t > 0 or -1.0)',
    'float raySphere(vec3 ro, vec3 rd, vec3 center, float radius) {',
    '  vec3 oc = ro - center;',
    '  float b = dot(oc, rd);',
    '  float c = dot(oc, oc) - radius * radius;',
    '  float disc = b * b - c;',
    '  if (disc < 0.0) return -1.0;',
    '  float t = -b - sqrt(disc);',
    '  return t > 0.001 ? t : -1.0;',
    '}',
    '',
    '// Exact 3D ray-vertical-cylinder intersection (returns t > 0 or -1.0)',
    'float rayCylY(vec3 ro, vec3 rd, vec2 cxz, float r, float y0, float y1) {',
    '  vec2 oc = ro.xz - cxz;',
    '  float a = dot(rd.xz, rd.xz);',
    '  if (a < 1e-6) return -1.0;',
    '  float b = dot(oc, rd.xz);',
    '  float c = dot(oc, oc) - r * r;',
    '  float disc = b * b - a * c;',
    '  if (disc < 0.0) return -1.0;',
    '  float t = (-b - sqrt(disc)) / a;',
    '  if (t <= 0.001) return -1.0;',
    '  float y = ro.y + rd.y * t;',
    '  if (y < y0 || y > y1) return -1.0;',
    '  return t;',
    '}',
    '',
    '// Physically accurate depth-sorted ray-traced gallery reflection (matId == 5)',
    '// Obeys exact 3D Law of Reflection from u_eyePos (live lens nodal point):',
    '//  - Reflects the live rotated 3D 4x5 view camera (front standard, bellows, rear standard, tripod)',
    '//  - Reflects Object A (Terracotta Sculptural Floor Lamp at x=1.342, z=6.00) at the right mirror edge',
    '//  - Reflects Object B (Hanging Brass Pendant Sphere at x=-0.58, y=2.921, z=6.00) at the top mirror edge',
    'vec3 sampleGalleryMirror(vec3 hitPos, vec3 N, out float outDist) {',
    '  vec3 I = normalize(hitPos - u_eyePos);',
    '  vec3 R = reflect(I, N);',
    '  vec3 lightDir = normalize(vec3(0.32, 0.85, -0.42));',
    '',
    '  // 1. Intersect gallery room box: x in [-3.4, 3.4], y in [0.0, 4.0], z back wall at +6.6',
    '  float tMin = 1000.0;',
    '  int hitFace = 0;',
    '  if (R.z > 0.001) {',
    '    float t = (6.6 - hitPos.z) / R.z;',
    '    if (t > 0.0 && t < tMin) { tMin = t; hitFace = 1; }',
    '  }',
    '  if (R.x < -0.001) {',
    '    float t = (-3.4 - hitPos.x) / R.x;',
    '    if (t > 0.0 && t < tMin) { tMin = t; hitFace = 2; }',
    '  }',
    '  if (R.x > 0.001) {',
    '    float t = (3.4 - hitPos.x) / R.x;',
    '    if (t > 0.0 && t < tMin) { tMin = t; hitFace = 3; }',
    '  }',
    '  if (R.y < -0.001) {',
    '    float t = (0.0 - hitPos.y) / R.y;',
    '    if (t > 0.0 && t < tMin) { tMin = t; hitFace = 4; }',
    '  }',
    '  if (R.y > 0.001) {',
    '    float t = (4.0 - hitPos.y) / R.y;',
    '    if (t > 0.0 && t < tMin) { tMin = t; hitFace = 5; }',
    '  }',
    '',
    '  vec3 P = hitPos + R * tMin;',
    '  vec3 refCol = vec3(0.76, 0.78, 0.80);',
    '  if (hitFace == 1) {',
    '    // Opposite gallery wall at z = +6.6 with doorway & framed prints',
    '    refCol = vec3(0.84, 0.83, 0.80);',
    '    if (abs(P.x) < 0.78 && P.y > 0.0 && P.y < 2.30) {',
    '      refCol = vec3(0.27, 0.29, 0.33);',
    '      if (abs(P.x) > 0.70 || P.y > 2.22) refCol = vec3(0.56, 0.53, 0.49);',
    '    } else if (abs(P.x - 1.65) < 0.46 && P.y > 1.08 && P.y < 2.08) {',
    '      refCol = vec3(0.95, 0.95, 0.93);',
    '      if (abs(P.x - 1.65) < 0.33 && P.y > 1.22 && P.y < 1.94) refCol = vec3(0.30, 0.37, 0.46);',
    '    } else if (abs(P.x + 1.65) < 0.46 && P.y > 1.08 && P.y < 2.08) {',
    '      refCol = vec3(0.95, 0.95, 0.93);',
    '      if (abs(P.x + 1.65) < 0.33 && P.y > 1.22 && P.y < 1.94) refCol = vec3(0.42, 0.36, 0.31);',
    '    }',
    '    if (P.y < 0.16) refCol = vec3(0.46, 0.41, 0.36);',
    '  } else if (hitFace == 2 || hitFace == 3) {',
    '    refCol = vec3(0.80, 0.79, 0.76);',
    '    float zMod = mod(P.z + 3.0, 1.5);',
    '    if (zMod > 0.35 && zMod < 1.15 && P.y > 1.05 && P.y < 2.05) {',
    '      refCol = vec3(0.95, 0.95, 0.93);',
    '      if (zMod > 0.47 && zMod < 1.03 && P.y > 1.20 && P.y < 1.90) {',
    '        refCol = vec3(0.34, 0.36, 0.39);',
    '      }',
    '    }',
    '    if (P.y < 0.16) refCol = vec3(0.46, 0.41, 0.36);',
    '  } else if (hitFace == 4) {',
    '    float cx = floor((P.x + 3.4) * 2.0);',
    '    float cz = floor((6.6 - P.z) * 2.0);',
    '    float chk = mod(cx + cz, 2.0);',
    '    refCol = mix(vec3(0.28, 0.29, 0.31), vec3(0.83, 0.81, 0.77), chk);',
    '  } else if (hitFace == 5) {',
    '    float zMod = mod(P.z + 4.0, 1.35);',
    '    refCol = (abs(P.x) < 1.6 && zMod > 0.28 && zMod < 1.08) ? vec3(0.96, 0.98, 1.0) : vec3(0.75, 0.74, 0.72);',
    '  }',
    '',
    '  // 2. Object A: Terracotta & Amber Sculptural Floor Lamp at (1.342, y, 6.00)',
    '  // Exact geometry (dL = 1.65 m, dO = 7.65 m, mirror x in [-0.24, +0.24]):',
    '  // Sensitivity dO/(dL+dO) = 0.823; at Front Shift = 0, sits half-in/half-out on right edge (+0.238);',
    '  // Front Shift -34 mm brings it 100% into the mirror; +34 mm moves it 100% out!',
    '  float tPed = rayCylY(hitPos, R, vec2(1.342, 6.00), 0.088, 0.0, 1.18);',
    '  if (tPed > 0.0 && tPed < tMin) {',
    '    tMin = tPed;',
    '    vec3 Ph = hitPos + R * tPed;',
    '    vec3 Nh = normalize(vec3(Ph.x - 1.342, 0.0, Ph.z - 6.00));',
    '    float ndl = max(dot(Nh, lightDir), 0.0);',
    '    vec3 pedCol = Ph.y < 0.10 ? vec3(0.18, 0.17, 0.16) : vec3(0.82, 0.31, 0.19);',
    '    refCol = pedCol * (0.42 + 0.68 * ndl);',
    '  }',
    '  float tNeck = rayCylY(hitPos, R, vec2(1.342, 6.00), 0.032, 1.18, 1.38);',
    '  if (tNeck > 0.0 && tNeck < tMin) {',
    '    tMin = tNeck;',
    '    vec3 Ph = hitPos + R * tNeck;',
    '    vec3 Nh = normalize(vec3(Ph.x - 1.342, 0.0, Ph.z - 6.00));',
    '    float ndl = max(dot(Nh, lightDir), 0.0);',
    '    refCol = vec3(0.78, 0.62, 0.28) * (0.45 + 0.75 * ndl);',
    '  }',
    '  float tOrb = raySphere(hitPos, R, vec3(1.342, 1.49, 6.00), 0.115);',
    '  if (tOrb > 0.0 && tOrb < tMin) {',
    '    tMin = tOrb;',
    '    vec3 Ph = hitPos + R * tOrb;',
    '    vec3 Nh = normalize(Ph - vec3(1.342, 1.49, 6.00));',
    '    float ndl = max(dot(Nh, lightDir), 0.0);',
    '    float rim = pow(1.0 - max(dot(Nh, -R), 0.0), 2.2);',
    '    refCol = mix(vec3(0.95, 0.60, 0.14), vec3(1.0, 0.93, 0.72), 0.35 + 0.45 * ndl) + vec3(0.22, 0.14, 0.04) * rim;',
    '  }',
    '',
    '  // 3. Object B: Hanging Brass & Sapphire Pendant Sphere at (-0.58, 2.921, 6.00)',
    '  // Exact geometry (mirror top y = +1.68): at Front Rise = 0, sits half-in/half-out at top edge (+1.678);',
    '  // Front Fall (-18 mm) brings it 100% into the mirror; Front Rise (+20 mm) moves it 100% out!',
    '  float tStem = rayCylY(hitPos, R, vec2(-0.58, 6.00), 0.016, 3.00, 4.00);',
    '  if (tStem > 0.0 && tStem < tMin) {',
    '    tMin = tStem;',
    '    refCol = vec3(0.18, 0.18, 0.20);',
    '  }',
    '  float tPend = raySphere(hitPos, R, vec3(-0.58, 2.921, 6.00), 0.088);',
    '  if (tPend > 0.0 && tPend < tMin) {',
    '    tMin = tPend;',
    '    vec3 Ph = hitPos + R * tPend;',
    '    vec3 Nh = normalize(Ph - vec3(-0.58, 2.921, 6.00));',
    '    float ndl = max(dot(Nh, lightDir), 0.0);',
    '    vec3 capCol = Nh.y > 0.58 ? vec3(0.76, 0.60, 0.28) : vec3(0.22, 0.54, 0.80);',
    '    refCol = capCol * (0.48 + 0.62 * ndl) + vec3(0.18) * pow(ndl, 10.0);',
    '  }',
    '',
    '  // 4. Live 4x5 View Camera & Tripod reflected in the mirror (depth-sorted!)',
    '  if (R.z > 0.001) {',
    '    // 4a. Tripod Head & 3 Spread Legs at u_cameraBasePos',
    '    float tTrip = (u_cameraBasePos.z + 0.04 - hitPos.z) / R.z;',
    '    if (tTrip > 0.01 && tTrip < tMin) {',
    '      vec3 Pt = hitPos + R * tTrip;',
    '      vec2 dt = Pt.xy - u_cameraBasePos.xy;',
    '      float below = -dt.y - 0.11;',
    '      bool hitCol  = abs(dt.x) < 0.022 && dt.y < -0.07 && dt.y > -0.26;',
    '      bool hitHead = abs(dt.x) < 0.048 && dt.y < -0.06 && dt.y > -0.14;',
    '      bool hitLegC = abs(dt.x) < 0.015 && below > 0.0 && Pt.y > 0.0;',
    '      bool hitLegL = abs(dt.x + below * 0.24) < 0.016 && below > 0.0 && Pt.y > 0.0;',
    '      bool hitLegR = abs(dt.x - below * 0.24) < 0.016 && below > 0.0 && Pt.y > 0.0;',
    '      if (hitHead || hitCol || hitLegC || hitLegL || hitLegR) {',
    '        tMin = tTrip;',
    '        refCol = hitHead ? vec3(0.20, 0.21, 0.23) : vec3(0.14, 0.15, 0.17);',
    '        // Subtle metallic highlight stripe on tripod legs',
    '        if (hitLegL || hitLegR) refCol += vec3(0.06);',
    '      }',
    '    }',
    '',
    '    // 4b. Live Rear Standard (oriented 3D 4x5 Film Back at u_rearPos)',
    '    float denomR = dot(R, u_rearFwd);',
    '    if (abs(denomR) > 0.02) {',
    '      float tRear = dot(u_rearPos - hitPos, u_rearFwd) / denomR;',
    '      if (tRear > 0.01 && tRear < tMin) {',
    '        vec3 Pr = hitPos + R * tRear;',
    '        vec3 rRel = Pr - u_rearPos;',
    '        vec2 dr = vec2(dot(rRel, u_rearRight), dot(rRel, u_rearUp));',
    '        float rHalfW = u_isPortrait > 0.5 ? 0.082 : 0.092;',
    '        float rHalfH = u_isPortrait > 0.5 ? 0.092 : 0.082;',
    '        bool hitBack = abs(dr.x) < rHalfW && abs(dr.y) < rHalfH;',
    '        bool hitKnob = (abs(abs(dr.x) - (rHalfW + 0.012)) < 0.014 && abs(dr.y + 0.04) < 0.016);',
    '        if (hitBack || hitKnob) {',
    '          tMin = tRear;',
    '          if (hitKnob) {',
    '            refCol = vec3(0.76, 0.62, 0.30); // brass movement knob',
    '          } else {',
    '            bool inner = abs(dr.x) < (rHalfW - 0.016) && abs(dr.y) < (rHalfH - 0.016);',
    '            refCol = inner ? vec3(0.22, 0.14, 0.10) : vec3(0.36, 0.22, 0.14); // walnut/mahogany 4x5 back',
    '          }',
    '        }',
    '      }',
    '    }',
    '',
    '    // 4c. Pleated Bellows bridging oriented Rear Standard (u_rearPos) to Front Standard (u_eyePos)',
    '    for (int bi = 1; bi <= 3; bi++) {',
    '      float f = float(bi) * 0.25;',
    '      vec3 PbCenter = mix(u_eyePos, u_rearPos, f);',
    '      vec3 bFwd = normalize(mix(u_frontFwd, u_rearFwd, f));',
    '      float denomB = dot(R, bFwd);',
    '      if (abs(denomB) > 0.02) {',
    '        float tBel = dot(PbCenter - hitPos, bFwd) / denomB;',
    '        if (tBel > 0.01 && tBel < tMin) {',
    '          vec3 bRight = normalize(mix(u_frontRight, u_rearRight, f));',
    '          vec3 bUp = normalize(mix(u_frontUp, u_rearUp, f));',
    '          vec3 Pb = hitPos + R * tBel;',
    '          vec3 bRel = Pb - PbCenter;',
    '          vec2 db = vec2(dot(bRel, bRight), dot(bRel, bUp));',
    '          float hw = mix(0.060, u_isPortrait > 0.5 ? 0.074 : 0.084, f);',
    '          float hh = mix(0.060, u_isPortrait > 0.5 ? 0.084 : 0.074, f);',
    '          if (abs(db.x) < hw && abs(db.y) < hh) {',
    '            tMin = tBel;',
    '            float pleat = mod(float(bi), 2.0) * 0.04;',
    '            refCol = vec3(0.11 + pleat, 0.11 + pleat, 0.12 + pleat);',
    '          }',
    '        }',
    '      }',
    '    }',
    '',
    '    // 4d. Live Front Standard (oriented 3D Lens Board + Brass Shutter Ring + Coated Lens Element at u_eyePos)',
    '    float denomF = dot(R, u_frontFwd);',
    '    if (abs(denomF) > 0.02) {',
    '      float tFront = dot(u_eyePos - hitPos, u_frontFwd) / denomF;',
    '      if (tFront > 0.01 && tFront < tMin) {',
    '        vec3 Pf = hitPos + R * tFront;',
    '        vec3 fRel = Pf - u_eyePos;',
    '        vec2 df = vec2(dot(fRel, u_frontRight), dot(fRel, u_frontUp));',
    '        float rLens = length(df);',
    '        bool hitBoard = abs(df.x) < 0.066 && abs(df.y) < 0.066;',
    '        bool hitFrontKnob = abs(abs(df.x) - 0.076) < 0.012 && abs(df.y + 0.03) < 0.014;',
    '        if (hitBoard || hitFrontKnob) {',
    '          tMin = tFront;',
    '          if (hitFrontKnob) {',
    '            refCol = vec3(0.78, 0.64, 0.30);',
    '          } else if (rLens < 0.024) {',
    '            // Multi-coated front lens glass with specular catchlight',
    '            float glint = smoothstep(0.011, 0.002, length(df - vec2(-0.007, 0.008)));',
    '            refCol = mix(vec3(0.08, 0.17, 0.30), vec3(0.82, 0.92, 1.0), glint * 0.85);',
    '          } else if (rLens < 0.033) {',
    '            refCol = vec3(0.10, 0.10, 0.11); // matte black inner barrel',
    '          } else if (rLens < 0.042) {',
    '            refCol = vec3(0.76, 0.63, 0.34); // brushed brass Copal shutter ring',
    '          } else {',
    '            bool border = abs(df.x) > 0.058 || abs(df.y) > 0.058;',
    '            refCol = border ? vec3(0.32, 0.33, 0.36) : vec3(0.15, 0.16, 0.18);',
    '          }',
    '        }',
    '      }',
    '    }',
    '  }',
    '',
    '  // Subtle silvered-mirror tint & very faint edge bevel sheen',
    '  outDist = tMin;',
    '  refCol = mix(refCol, vec3(0.84, 0.89, 0.91), 0.09);',
    '  return refCol;',
    '}',
    '',
    'void main() {',
    '  vec3 N = normalize(v_normal);',
    '  vec3 V = normalize(u_eyePos - v_worldPos);',
    '  vec3 L = normalize(u_sunDir);',
    '  int mid = int(v_matId + 0.5);',
    '',
    '  vec3 albedo = v_color;',
    '  float specPow = 24.0;',
    '  float specStr = 0.08;',
    '  bool unlit = false;',
    '  float mirrorDist = 0.0;',
    '',
    '  if (mid == 1) {',
    '    // Ashlar stone blocks with mortar lines & subtle block variation',
    '    float row = floor(v_uv.y * 2.2);',
    '    float col = floor(v_uv.x * 1.1 + mod(row, 2.0) * 0.5);',
    '    vec2 f = vec2(fract(v_uv.x * 1.1 + mod(row, 2.0) * 0.5), fract(v_uv.y * 2.2));',
    '    float mortar = step(0.035, f.x) * step(0.045, f.y);',
    '    float tone = 0.93 + 0.13 * hash21(vec2(col, row));',
    '    albedo = mix(albedo * 0.72, albedo * tone, mortar);',
    '    specStr = 0.04;',
    '  } else if (mid == 2) {',
    '    // Architectural mullioned window glazing',
    '    vec2 gf = fract(v_uv * vec2(3.0, 5.0));',
    '    float frame = step(0.08, gf.x) * step(0.07, gf.y);',
    '    vec3 skyRef = mix(vec3(0.14, 0.20, 0.28), vec3(0.45, 0.58, 0.72), clamp(v_uv.y, 0.0, 1.0));',
    '    albedo = mix(vec3(0.24, 0.23, 0.22), skyRef, frame);',
    '    specPow = 64.0;',
    '    specStr = 0.45 * frame;',
    '  } else if (mid == 3) {',
    '    // Street pavers / flagstones',
    '    vec2 pf = fract(v_uv * 1.0);',
    '    vec2 pi = floor(v_uv * 1.0);',
    '    float joint = step(0.04, pf.x) * step(0.04, pf.y);',
    '    float tone = 0.90 + 0.16 * hash21(pi);',
    '    albedo = mix(albedo * 0.65, albedo * tone, joint);',
    '    specStr = 0.05;',
    '  } else if (mid == 4) {',
    '    // Checkered gallery marble floor',
    '    vec2 tile = floor(v_uv * 2.0);',
    '    float chk = mod(tile.x + tile.y, 2.0);',
    '    vec2 tf = fract(v_uv * 2.0);',
    '    float grout = step(0.025, tf.x) * step(0.025, tf.y);',
    '    vec3 cA = vec3(0.27, 0.28, 0.30);',
    '    vec3 cB = vec3(0.86, 0.84, 0.80);',
    '    albedo = mix(vec3(0.48, 0.47, 0.45), mix(cA, cB, chk), grout);',
    '    specPow = 48.0;',
    '    specStr = 0.22;',
    '  } else if (mid == 5) {',
    '    // Real ray-traced gallery mirror',
    '    albedo = sampleGalleryMirror(v_worldPos, N, mirrorDist);',
    '    unlit = true;',
    '  } else if (mid == 6) {',
    '    // Tabletop studio technical measurement mat (smooth distance-filtered 5cm & 25cm grid)',
    '    float distCam = length(v_worldPos - u_eyePos);',
    '    float aa = clamp(distCam * 0.032, 0.025, 0.16);',
    '    vec2 gMinor = abs(fract(v_uv * 20.0 - 0.5) - 0.5);',
    '    vec2 gMajor = abs(fract(v_uv * 4.0 - 0.5) - 0.5);',
    '    float lineMinor = (1.0 - smoothstep(0.02, 0.02 + aa * 2.4, min(gMinor.x, gMinor.y))) * clamp(1.3 - distCam * 0.35, 0.25, 1.0);',
    '    float lineMajor = 1.0 - smoothstep(0.012, 0.012 + aa * 0.85, min(gMajor.x, gMajor.y));',
    '    albedo = mix(albedo, albedo * 0.85, lineMinor * 0.50);',
    '    albedo = mix(albedo, vec3(0.24, 0.36, 0.54), lineMajor * 0.62);',
    '    specStr = 0.05;',
    '  } else if (mid == 7) {',
    '    // Framed monochrome gallery print (mountain & horizon study)',
    '    vec2 uv = v_uv;',
    '    if (uv.x < 0.14 || uv.x > 0.86 || uv.y < 0.15 || uv.y > 0.85) {',
    '      albedo = vec3(0.95, 0.94, 0.92); // museum rag mat',
    '    } else {',
    '      vec2 p = (uv - vec2(0.14, 0.15)) / vec2(0.72, 0.70);',
    '      float ridge = 0.42 + 0.14 * sin(p.x * 5.2 + v_color.r * 6.0) + 0.06 * cos(p.x * 13.0);',
    '      float ridge2 = 0.28 + 0.09 * sin(p.x * 3.8 + 1.4);',
    '      if (p.y > ridge) {',
    '        albedo = mix(vec3(0.74, 0.76, 0.78), vec3(0.45, 0.47, 0.50), p.y);',
    '      } else if (p.y > ridge2) {',
    '        albedo = vec3(0.28, 0.29, 0.31);',
    '      } else {',
    '        albedo = vec3(0.16, 0.17, 0.18);',
    '      }',
    '    }',
    '    specPow = 32.0;',
    '    specStr = 0.12;',
    '  } else if (mid == 8) {',
    '    // Studio calibration target (precision checkerboard + color swatches)',
    '    vec2 uv = v_uv;',
    '    if (uv.x < 0.05 || uv.x > 0.95 || uv.y < 0.05 || uv.y > 0.95) {',
    '      albedo = vec3(0.14, 0.14, 0.15);',
    '    } else if (uv.y > 0.32) {',
    '      vec2 c = floor(uv * vec2(8.0, 6.0));',
    '      float chk = mod(c.x + c.y, 2.0);',
    '      albedo = mix(vec3(0.14, 0.15, 0.16), vec3(0.93, 0.92, 0.90), chk);',
    '    } else {',
    '      float band = floor(uv.x * 6.0);',
    '      if (band < 1.0) albedo = vec3(0.72, 0.24, 0.22);',
    '      else if (band < 2.0) albedo = vec3(0.84, 0.62, 0.20);',
    '      else if (band < 3.0) albedo = vec3(0.26, 0.56, 0.36);',
    '      else if (band < 4.0) albedo = vec3(0.20, 0.42, 0.72);',
    '      else if (band < 5.0) albedo = vec3(0.48, 0.48, 0.48);',
    '      else albedo = vec3(0.90, 0.90, 0.90);',
    '    }',
    '    specStr = 0.05;',
    '  } else if (mid == 9) {',
    '    // Ceramic / metallic studio object with smooth highlight',
    '    specPow = 54.0;',
    '    specStr = 0.36;',
    '  }',
    '',
    '  vec3 color;',
    '  if (unlit) {',
    '    color = albedo;',
    '  } else {',
    '    float ndl = max(dot(N, L), 0.0);',
    '    // Soft fill light from opposite side for readable architectural shadows',
    '    vec3 Lfill = normalize(vec3(-L.x, 0.4, -L.z * 0.5 + 0.5));',
    '    float fill = max(dot(N, Lfill), 0.0) * 0.24;',
    '    vec3 hemi = mix(u_ambGround, u_ambSky, N.y * 0.5 + 0.5);',
    '    vec3 H = normalize(L + V);',
    '    float spec = pow(max(dot(N, H), 0.0), specPow) * specStr * step(0.01, ndl);',
    '    color = albedo * (hemi * 0.52 + u_sunColor * (ndl * 0.72 + fill)) + u_sunColor * spec;',
    '  }',
    '',
    '  // Subtle atmospheric aerial perspective for distant outdoor architecture',
    '  if (u_fogDensity > 0.0001) {',
    '    float dist = length(v_worldPos - u_eyePos);',
    '    float fogF = 1.0 - exp(-dist * u_fogDensity);',
    '    color = mix(color, u_fogColor, clamp(fogF, 0.0, 0.55));',
    '  }',
    '',
    '  // Optional exact 3D Scheimpflug Focus Plane & Depth-of-Field Wedge highlight',
    '  // For mirror pixels (mid == 5), evaluate at exact virtual image position behind mirror',
    '  if (u_showScheimpflug > 0.5) {',
    '    vec3 focusSamplePos = (mid == 5) ? (v_worldPos + normalize(v_worldPos - u_eyePos) * mirrorDist) : v_worldPos;',
    '    vec3 pRel = focusSamplePos - u_eyePos;',
    '    float projFilm = dot(pRel, u_scheimFilmNormal);',
    '    if (projFilm > 0.02) {',
    '      // Exact dimensionless CoC ratio rho = c_blur / c_max (<= 1.0 lies inside Focus Wedge)',
    '      float num = abs(dot(pRel, u_scheimRawNormal) - u_scheimRhs);',
    '      float den = max(u_scheimEpsF * projFilm, 1e-6);',
    '      float rho = num / den;',
    '      float inWedge = 1.0 - smoothstep(0.95, 1.05, rho);',
    '      float edgeBand = 1.0 - smoothstep(0.0, 0.085, abs(rho - 1.0));',
    '      float planeDist = abs(dot(u_scheimNormal, focusSamplePos) - u_scheimD);',
    '      float nearMask = smoothstep(2.4, 1.2, rho);',
    '      float coreLine = (1.0 - smoothstep(0.0, u_scheimBandWidth * 0.42, planeDist)) * nearMask;',
    '      float coreHalo = (1.0 - smoothstep(0.0, u_scheimBandWidth * 1.05, planeDist)) * nearMask;',
    '      vec3 wedgeFill = vec3(0.14, 0.72, 0.68);',
    '      vec3 wedgeEdge = vec3(0.08, 0.88, 0.82);',
    '      vec3 focusGold = vec3(1.0, 0.70, 0.14);',
    '      color = mix(color, wedgeFill, inWedge * 0.28);',
    '      color = mix(color, wedgeEdge, edgeBand * 0.52);',
    '      color = mix(color, focusGold, coreHalo * 0.22 + coreLine * 0.68);',
    '    }',
    '  }',
    '',
    '  float vig = computeImageCircleFactor();',
    '  color *= vig;',
    '  gl_FragColor = vec4(color, 1.0);',
    '}'
  ].join('\n');

  function compileShader(gl, type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      var err = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error('Shader compile error: ' + err);
    }
    return sh;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    var vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    var fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    var prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      var err = gl.getProgramInfoLog(prog);
      gl.deleteProgram(prog);
      throw new Error('Program link error: ' + err);
    }
    return prog;
  }

  function ViewCameraRenderer(canvas) {
    this.canvas = canvas;
    var gl = canvas.getContext('webgl', { antialias: true, preserveDrawingBuffer: false }) ||
             canvas.getContext('experimental-webgl', { antialias: true });
    if (!gl) {
      throw new Error('WebGL not supported');
    }
    this.gl = gl;

    this.skyProg = createProgram(gl, SKY_VS, SKY_FS);
    this.sceneProg = createProgram(gl, SCENE_VS, SCENE_FS);

    this.skyLoc = {
      a_pos: gl.getAttribLocation(this.skyProg, 'a_pos'),
      u_resolution: gl.getUniformLocation(this.skyProg, 'u_resolution'),
      u_filmSize: gl.getUniformLocation(this.skyProg, 'u_filmSize'),
      u_filmOffset: gl.getUniformLocation(this.skyProg, 'u_filmOffset'),
      u_lensBackAxis: gl.getUniformLocation(this.skyProg, 'u_lensBackAxis'),
      u_maxFieldAngle: gl.getUniformLocation(this.skyProg, 'u_maxFieldAngle'),
      u_invert: gl.getUniformLocation(this.skyProg, 'u_invert'),
      u_enableVignette: gl.getUniformLocation(this.skyProg, 'u_enableVignette'),
      u_filmToWorld: gl.getUniformLocation(this.skyProg, 'u_filmToWorld'),
      u_skyZenith: gl.getUniformLocation(this.skyProg, 'u_skyZenith'),
      u_skyHorizon: gl.getUniformLocation(this.skyProg, 'u_skyHorizon'),
      u_skyGround: gl.getUniformLocation(this.skyProg, 'u_skyGround'),
      u_sunDir: gl.getUniformLocation(this.skyProg, 'u_sunDir'),
      u_isIndoor: gl.getUniformLocation(this.skyProg, 'u_isIndoor')
    };

    this.sceneLoc = {
      a_pos: gl.getAttribLocation(this.sceneProg, 'a_pos'),
      a_norm: gl.getAttribLocation(this.sceneProg, 'a_norm'),
      a_color: gl.getAttribLocation(this.sceneProg, 'a_color'),
      a_uv: gl.getAttribLocation(this.sceneProg, 'a_uv'),
      a_matId: gl.getAttribLocation(this.sceneProg, 'a_matId'),
      u_view: gl.getUniformLocation(this.sceneProg, 'u_view'),
      u_proj: gl.getUniformLocation(this.sceneProg, 'u_proj'),
      u_resolution: gl.getUniformLocation(this.sceneProg, 'u_resolution'),
      u_filmSize: gl.getUniformLocation(this.sceneProg, 'u_filmSize'),
      u_filmOffset: gl.getUniformLocation(this.sceneProg, 'u_filmOffset'),
      u_lensBackAxis: gl.getUniformLocation(this.sceneProg, 'u_lensBackAxis'),
      u_maxFieldAngle: gl.getUniformLocation(this.sceneProg, 'u_maxFieldAngle'),
      u_invert: gl.getUniformLocation(this.sceneProg, 'u_invert'),
      u_enableVignette: gl.getUniformLocation(this.sceneProg, 'u_enableVignette'),
      u_eyePos: gl.getUniformLocation(this.sceneProg, 'u_eyePos'),
      u_rearPos: gl.getUniformLocation(this.sceneProg, 'u_rearPos'),
      u_cameraBasePos: gl.getUniformLocation(this.sceneProg, 'u_cameraBasePos'),
      u_frontRight: gl.getUniformLocation(this.sceneProg, 'u_frontRight'),
      u_frontUp: gl.getUniformLocation(this.sceneProg, 'u_frontUp'),
      u_frontFwd: gl.getUniformLocation(this.sceneProg, 'u_frontFwd'),
      u_rearRight: gl.getUniformLocation(this.sceneProg, 'u_rearRight'),
      u_rearUp: gl.getUniformLocation(this.sceneProg, 'u_rearUp'),
      u_rearFwd: gl.getUniformLocation(this.sceneProg, 'u_rearFwd'),
      u_isPortrait: gl.getUniformLocation(this.sceneProg, 'u_isPortrait'),
      u_sunDir: gl.getUniformLocation(this.sceneProg, 'u_sunDir'),
      u_sunColor: gl.getUniformLocation(this.sceneProg, 'u_sunColor'),
      u_ambSky: gl.getUniformLocation(this.sceneProg, 'u_ambSky'),
      u_ambGround: gl.getUniformLocation(this.sceneProg, 'u_ambGround'),
      u_fogColor: gl.getUniformLocation(this.sceneProg, 'u_fogColor'),
      u_fogDensity: gl.getUniformLocation(this.sceneProg, 'u_fogDensity'),
      u_showScheimpflug: gl.getUniformLocation(this.sceneProg, 'u_showScheimpflug'),
      u_scheimNormal: gl.getUniformLocation(this.sceneProg, 'u_scheimNormal'),
      u_scheimD: gl.getUniformLocation(this.sceneProg, 'u_scheimD'),
      u_scheimBandWidth: gl.getUniformLocation(this.sceneProg, 'u_scheimBandWidth'),
      u_scheimRawNormal: gl.getUniformLocation(this.sceneProg, 'u_scheimRawNormal'),
      u_scheimFilmNormal: gl.getUniformLocation(this.sceneProg, 'u_scheimFilmNormal'),
      u_scheimRhs: gl.getUniformLocation(this.sceneProg, 'u_scheimRhs'),
      u_scheimEpsF: gl.getUniformLocation(this.sceneProg, 'u_scheimEpsF')
    };

    // Full-screen quad for sky backdrop
    this.skyVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyVbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      -1, -1,  1, -1,  -1, 1,
      -1,  1,  1, -1,   1, 1
    ]), gl.STATIC_DRAW);

    // Interleaved scene geometry VBO: [x,y,z, nx,ny,nz, r,g,b, u,v, matId] = 12 floats / vertex
    this.sceneVbo = gl.createBuffer();
    this.vertexCount = 0;
    this.activeScene = null;
  }

  ViewCameraRenderer.prototype.uploadScene = function (scene) {
    var gl = this.gl;
    this.activeScene = scene;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.sceneVbo);
    gl.bufferData(gl.ARRAY_BUFFER, scene.vertices, gl.STATIC_DRAW);
    this.vertexCount = scene.vertexCount;
  };

  ViewCameraRenderer.prototype.resize = function (width, height) {
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    this.gl.viewport(0, 0, width, height);
  };

  ViewCameraRenderer.prototype.render = function (optics, options) {
    var gl = this.gl;
    var scene = this.activeScene;
    if (!scene) return;

    var w = this.canvas.width;
    var h = this.canvas.height;
    gl.viewport(0, 0, w, h);
    gl.clearColor(0.05, 0.05, 0.06, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    var invertSign = options.invertGroundGlass ? -1.0 : 1.0;
    var enableVig = options.enableVignette ? 1.0 : 0.0;

    // 1. Sky / Backdrop Pass (depth write off)
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.useProgram(this.skyProg);

    // Compute 3x3 column-major filmToWorld matrix = Rbase * RF
    var Rb = optics.Rbase;
    var Rf = optics.RF;
    // Row-major RfilmWorld = Rb * Rf
    var r00 = Rb[0] * Rf[0] + Rb[1] * Rf[3] + Rb[2] * Rf[6];
    var r01 = Rb[0] * Rf[1] + Rb[1] * Rf[4] + Rb[2] * Rf[7];
    var r02 = Rb[0] * Rf[2] + Rb[1] * Rf[5] + Rb[2] * Rf[8];
    var r10 = Rb[3] * Rf[0] + Rb[4] * Rf[3] + Rb[5] * Rf[6];
    var r11 = Rb[3] * Rf[1] + Rb[4] * Rf[4] + Rb[5] * Rf[7];
    var r12 = Rb[3] * Rf[2] + Rb[4] * Rf[5] + Rb[5] * Rf[8];
    var r20 = Rb[6] * Rf[0] + Rb[7] * Rf[3] + Rb[8] * Rf[6];
    var r21 = Rb[6] * Rf[1] + Rb[7] * Rf[4] + Rb[8] * Rf[7];
    var r22 = Rb[6] * Rf[2] + Rb[7] * Rf[5] + Rb[8] * Rf[8];
    // Column-major for WebGL mat3
    var filmToWorldCol = new Float32Array([
      r00, r10, r20,
      r01, r11, r21,
      r02, r12, r22
    ]);

    var sl = this.skyLoc;
    gl.uniform2f(sl.u_resolution, w, h);
    gl.uniform2f(sl.u_filmSize, optics.Wf, optics.Hf);
    gl.uniform3fv(sl.u_filmOffset, optics.filmOffsetInFilm);
    gl.uniform3fv(sl.u_lensBackAxis, optics.lensBackAxisInFilm);
    gl.uniform1f(sl.u_maxFieldAngle, optics.maxFieldAngleRad);
    gl.uniform1f(sl.u_invert, invertSign);
    gl.uniform1f(sl.u_enableVignette, enableVig);
    gl.uniformMatrix3fv(sl.u_filmToWorld, false, filmToWorldCol);
    gl.uniform3fv(sl.u_skyZenith, scene.lighting.skyZenith);
    gl.uniform3fv(sl.u_skyHorizon, scene.lighting.skyHorizon);
    gl.uniform3fv(sl.u_skyGround, scene.lighting.skyGround);
    gl.uniform3fv(sl.u_sunDir, scene.lighting.sunDir);
    gl.uniform1f(sl.u_isIndoor, scene.lighting.isIndoor ? 1.0 : 0.0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyVbo);
    gl.enableVertexAttribArray(sl.a_pos);
    gl.vertexAttribPointer(sl.a_pos, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.disableVertexAttribArray(sl.a_pos);

    // 2. 3D Scene Pass
    gl.depthMask(true);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    gl.useProgram(this.sceneProg);

    var ml = this.sceneLoc;
    gl.uniformMatrix4fv(ml.u_view, false, optics.viewMatrix);
    gl.uniformMatrix4fv(ml.u_proj, false, optics.projMatrix);
    gl.uniform2f(ml.u_resolution, w, h);
    gl.uniform2f(ml.u_filmSize, optics.Wf, optics.Hf);
    gl.uniform3fv(ml.u_filmOffset, optics.filmOffsetInFilm);
    gl.uniform3fv(ml.u_lensBackAxis, optics.lensBackAxisInFilm);
    gl.uniform1f(ml.u_maxFieldAngle, optics.maxFieldAngleRad);
    gl.uniform1f(ml.u_invert, invertSign);
    gl.uniform1f(ml.u_enableVignette, enableVig);

    gl.uniform3fv(ml.u_eyePos, optics.lensWorldPos);
    gl.uniform3fv(ml.u_rearPos, optics.rearWorldPos);
    gl.uniform3fv(ml.u_cameraBasePos, optics.cameraBasePos);
    gl.uniform3fv(ml.u_frontRight, optics.frontBasisWorld.right);
    gl.uniform3fv(ml.u_frontUp, optics.frontBasisWorld.up);
    gl.uniform3fv(ml.u_frontFwd, optics.frontBasisWorld.fwd);
    gl.uniform3fv(ml.u_rearRight, optics.rearBasisWorld.right);
    gl.uniform3fv(ml.u_rearUp, optics.rearBasisWorld.up);
    gl.uniform3fv(ml.u_rearFwd, optics.rearBasisWorld.fwd);
    gl.uniform1f(ml.u_isPortrait, options.portrait ? 1.0 : 0.0);
    gl.uniform3fv(ml.u_sunDir, scene.lighting.sunDir);
    gl.uniform3fv(ml.u_sunColor, scene.lighting.sunColor);
    gl.uniform3fv(ml.u_ambSky, scene.lighting.ambSky);
    gl.uniform3fv(ml.u_ambGround, scene.lighting.ambGround);
    gl.uniform3fv(ml.u_fogColor, scene.lighting.fogColor);
    gl.uniform1f(ml.u_fogDensity, scene.lighting.fogDensity);

    var showScheim = (options.showScheimpflug && optics.scheimpflug.valid) ? 1.0 : 0.0;
    gl.uniform1f(ml.u_showScheimpflug, showScheim);
    gl.uniform3fv(ml.u_scheimNormal, optics.scheimpflug.normalWorld);
    gl.uniform1f(ml.u_scheimD, optics.scheimpflug.dWorld);
    gl.uniform1f(ml.u_scheimBandWidth, scene.scheimpflugBandWidth || 0.25);
    gl.uniform3fv(ml.u_scheimRawNormal, optics.scheimpflug.rawNormalWorld);
    gl.uniform3fv(ml.u_scheimFilmNormal, optics.scheimpflug.filmNormalWorld);
    gl.uniform1f(ml.u_scheimRhs, optics.scheimpflug.rhs);
    gl.uniform1f(ml.u_scheimEpsF, optics.scheimpflug.wedgeEps * (optics.spec.focalLengthMm / 1000.0));

    var stride = 12 * 4;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.sceneVbo);
    gl.enableVertexAttribArray(ml.a_pos);
    gl.enableVertexAttribArray(ml.a_norm);
    gl.enableVertexAttribArray(ml.a_color);
    gl.enableVertexAttribArray(ml.a_uv);
    gl.enableVertexAttribArray(ml.a_matId);

    gl.vertexAttribPointer(ml.a_pos,   3, gl.FLOAT, false, stride, 0);
    gl.vertexAttribPointer(ml.a_norm,  3, gl.FLOAT, false, stride, 3 * 4);
    gl.vertexAttribPointer(ml.a_color, 3, gl.FLOAT, false, stride, 6 * 4);
    gl.vertexAttribPointer(ml.a_uv,    2, gl.FLOAT, false, stride, 9 * 4);
    gl.vertexAttribPointer(ml.a_matId, 1, gl.FLOAT, false, stride, 11 * 4);

    gl.drawArrays(gl.TRIANGLES, 0, this.vertexCount);

    gl.disableVertexAttribArray(ml.a_pos);
    gl.disableVertexAttribArray(ml.a_norm);
    gl.disableVertexAttribArray(ml.a_color);
    gl.disableVertexAttribArray(ml.a_uv);
    gl.disableVertexAttribArray(ml.a_matId);
  };

  global.ViewCameraRenderer = ViewCameraRenderer;
})(window);
