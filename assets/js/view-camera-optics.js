/* Physically accurate 4x5 large-format view camera optics engine
 * All linear measurements internally in meters (UI controls in millimeters).
 * Right-handed coordinate system: +X right, +Y up, -Z forward into scene.
 */
(function (global) {
  'use strict';

  var DEG2RAD = Math.PI / 180;
  var RAD2DEG = 180 / Math.PI;

  var CAMERA_SPEC = {
    focalLengthMm: 150.0,
    imageCircleDiameterMm: 230.0,
    filmWidthMm: 120.0,   // Standard 4x5" active image area (landscape)
    filmHeightMm: 96.0,
    cocMm: 0.10           // Standard 4x5 circle of confusion (d_diag / 1500 ≈ 0.10 mm)
  };

  function vec3(x, y, z) {
    return [x, y, z];
  }

  function vAdd(a, b) {
    return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  }

  function vSub(a, b) {
    return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  }

  function vScale(a, s) {
    return [a[0] * s, a[1] * s, a[2] * s];
  }

  function vDot(a, b) {
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  }

  function vLen(a) {
    return Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
  }

  function vNorm(a) {
    var l = vLen(a);
    return l > 1e-9 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 0, 0];
  }

  // 3x3 row-major rotation matrices
  function rotX(rad) {
    var c = Math.cos(rad);
    var s = Math.sin(rad);
    return [
      1, 0, 0,
      0, c, -s,
      0, s, c
    ];
  }

  function rotY(rad) {
    var c = Math.cos(rad);
    var s = Math.sin(rad);
    return [
      c, 0, s,
      0, 1, 0,
      -s, 0, c
    ];
  }

  function m3Mul(A, B) {
    return [
      A[0] * B[0] + A[1] * B[3] + A[2] * B[6],
      A[0] * B[1] + A[1] * B[4] + A[2] * B[7],
      A[0] * B[2] + A[1] * B[5] + A[2] * B[8],

      A[3] * B[0] + A[4] * B[3] + A[5] * B[6],
      A[3] * B[1] + A[4] * B[4] + A[5] * B[7],
      A[3] * B[2] + A[4] * B[5] + A[5] * B[8],

      A[6] * B[0] + A[7] * B[3] + A[8] * B[6],
      A[6] * B[1] + A[7] * B[4] + A[8] * B[7],
      A[6] * B[2] + A[7] * B[5] + A[8] * B[8]
    ];
  }

  function m3Transpose(M) {
    return [
      M[0], M[3], M[6],
      M[1], M[4], M[7],
      M[2], M[5], M[8]
    ];
  }

  function m3Vec(M, v) {
    return [
      M[0] * v[0] + M[1] * v[1] + M[2] * v[2],
      M[3] * v[0] + M[4] * v[1] + M[5] * v[2],
      M[6] * v[0] + M[7] * v[1] + M[8] * v[2]
    ];
  }

  /**
   * Compute full physical state, WebGL matrices, image circle metrics, and Scheimpflug plane.
   *
   * state = {
   *   frontRise, frontShift, frontTilt, frontSwing,
   *   rearRise,  rearShift,  rearTilt,  rearSwing,
   *   basePitch, baseYaw,
   *   portrait, invertGroundGlass
   * }
   * sceneCam = { position: [x,y,z], baseYawOffset, basePitchOffset, focusDistanceM }
   */
  function computeOptics(state, sceneCam) {
    var fMm = CAMERA_SPEC.focalLengthMm;
    var fM = fMm / 1000.0;
    var focusDistM = Math.max(sceneCam.focusDistanceM || 10.0, fM * 2.5);
    // Thin-lens bellows extension d = f * Z / (Z - f)
    var dM = (fM * focusDistM) / (focusDistM - fM);
    var dMm = dM * 1000.0;

    var filmWMm = state.portrait ? CAMERA_SPEC.filmHeightMm : CAMERA_SPEC.filmWidthMm;
    var filmHMm = state.portrait ? CAMERA_SPEC.filmWidthMm : CAMERA_SPEC.filmHeightMm;
    var Wf = filmWMm / 1000.0;
    var Hf = filmHMm / 1000.0;

    // Max half-angle of coverage for the lens image circle at infinity
    var radiusICMm = CAMERA_SPEC.imageCircleDiameterMm * 0.5;
    var maxFieldAngleRad = Math.atan(radiusICMm / fMm);

    // Camera base orientation in world space
    var totalPitchDeg = (sceneCam.basePitchOffset || 0) + state.basePitch;
    var totalYawDeg = (sceneCam.baseYawOffset || 0) + state.baseYaw;
    var Rbase = m3Mul(rotY(-totalYawDeg * DEG2RAD), rotX(totalPitchDeg * DEG2RAD));

    // Front standard (Lens Plane) in Rail Space
    var Lrail = vec3(state.frontShift / 1000.0, state.frontRise / 1000.0, 0.0);
    // Forward tilt (+frontTilt) leans top toward -Z (rotX(-alpha))
    // Right swing (+frontSwing) aims optical axis right toward +X (rotY(-beta))
    var RL = m3Mul(rotY(-state.frontSwing * DEG2RAD), rotX(-state.frontTilt * DEG2RAD));
    var aLrail = m3Vec(RL, [0, 0, -1]); // Lens forward optical axis
    var bLrail = m3Vec(RL, [0, 0, 1]);  // Lens backward optical axis (toward film)

    // Rear standard (Film Plane) in Rail Space
    var Frail = vec3(state.rearShift / 1000.0, state.rearRise / 1000.0, dM);
    var RF = m3Mul(rotY(-state.rearSwing * DEG2RAD), rotX(-state.rearTilt * DEG2RAD));
    var RFt = m3Transpose(RF);
    var nFrail = m3Vec(RF, [0, 0, -1]); // Film plane normal pointing forward toward lens

    // Vector from lens nodal point L to film center F expressed in Film-Aligned Lens Frame
    var FminusL = vSub(Frail, Lrail);
    var fInFilm = m3Vec(RFt, FminusL);
    var fx = fInFilm[0];
    var fy = fInFilm[1];
    var fz = Math.max(fInFilm[2], 0.025); // perpendicular lens-to-film distance

    // Lens backward optical axis in Film-Aligned Lens Frame (for per-pixel image circle angle)
    var bLinFilm = vNorm(m3Vec(RFt, bLrail));

    // World-space positions & orientations
    var Cw = [
      sceneCam.position[0] + (state.tripodX || 0),
      sceneCam.position[1],
      sceneCam.position[2]
    ];
    var Lw = vAdd(Cw, m3Vec(Rbase, Lrail));
    var Fw = vAdd(Cw, m3Vec(Rbase, Frail));
    var RfilmWorld = m3Mul(Rbase, RF);
    var RfilmWorldT = m3Transpose(RfilmWorld);
    var RlensWorld = m3Mul(Rbase, RL);

    // Orthonormal world axes for live 3D camera reflection in Gallery mirror
    var frontRightWorld = m3Vec(RlensWorld, [1, 0, 0]);
    var frontUpWorld    = m3Vec(RlensWorld, [0, 1, 0]);
    var frontFwdWorld   = m3Vec(RlensWorld, [0, 0, -1]);
    var rearRightWorld  = m3Vec(RfilmWorld, [1, 0, 0]);
    var rearUpWorld     = m3Vec(RfilmWorld, [0, 1, 0]);
    var rearFwdWorld    = m3Vec(RfilmWorld, [0, 0, -1]);

    // Build column-major 4x4 View Matrix: p_tilde = RfilmWorld^T * (P_world - L_world)
    var negEye = vScale(m3Vec(RfilmWorldT, Lw), -1.0);
    var viewMatrix = new Float32Array([
      RfilmWorldT[0], RfilmWorldT[3], RfilmWorldT[6], 0,
      RfilmWorldT[1], RfilmWorldT[4], RfilmWorldT[7], 0,
      RfilmWorldT[2], RfilmWorldT[5], RfilmWorldT[8], 0,
      negEye[0],      negEye[1],      negEye[2],      1
    ]);

    // Build exact off-axis 4x4 WebGL Projection Matrix (column-major)
    var near = 0.08;
    var far = 160.0;
    var s = state.invertGroundGlass ? -1.0 : 1.0;
    var m00 = s * (2.0 * fz / Wf);
    var m11 = s * (2.0 * fz / Hf);
    var m02 = s * (-2.0 * fx / Wf);
    var m12 = s * (-2.0 * fy / Hf);
    var m22 = -(far + near) / (far - near);
    var m23 = -(2.0 * far * near) / (far - near);

    var projMatrix = new Float32Array([
      m00, 0,   0,   0,
      0,   m11, 0,   0,
      m02, m12, m22, -1,
      0,   0,   m23, 0
    ]);

    // Exact 3D Scheimpflug Plane & Depth-of-Field Wedge in Rail Space:
    // Center plane: (P - L) . (fz * aL - fM * nF) = fz * fM
    // Near bound:   (P - L) . (fz * aL - fM * (1 - eps) * nF) = fz * fM
    // Far bound:    (P - L) . (fz * aL - fM * (1 + eps) * nF) = fz * fM
    // where eps = (fStop * cocM) / fM (dimensionless CoC tolerance at fixed f-stop)
    var fStop = sceneCam.fStop || 16.0;
    var cocM = CAMERA_SPEC.cocMm / 1000.0;
    var wedgeEps = (fStop * cocM) / fM;

    var scheimNrail = vSub(vScale(aLrail, fz), vScale(nFrail, fM));
    var scheimLen = vLen(scheimNrail);
    var isParallelStandards = (1.0 - vDot(aLrail, nFrail)) < 1e-6;
    // When standards are parallel and fz <= fM, conjugate plane lies at infinity or behind lens (virtual-only)
    var isVirtualOnly = isParallelStandards && (fz <= fM + 1e-6);
    var scheimValid = scheimLen > 1e-6 && !isVirtualOnly;
    var scheimNormalWorld = [0, 0, -1];
    var scheimDWorld = 0;
    var scheimAngleSideDeg = 0;
    var scheimAngleTopDeg = 0;
    var scheimAngleToFilmDeg = 0;
    var scheimWorldFromVertDeg = 0;

    // Exact unnormalized world-space vectors for per-pixel CoC ratio rho(P) in GLSL:
    // rho(P) = |(P - L) . N_raw_w - fz*fM| / (wedgeEps * fM * ((P - L) . nF_world))
    var scheimRawNormalWorld = m3Vec(Rbase, scheimNrail);
    var filmNormalWorld = vNorm(m3Vec(Rbase, nFrail));
    var scheimRhs = fz * fM;

    // Exact near & far wedge boundary planes in rail space (for schematics & telemetry)
    var nearNrailRaw = vSub(vScale(aLrail, fz), vScale(nFrail, fM * (1.0 - wedgeEps)));
    var farNrailRaw  = vSub(vScale(aLrail, fz), vScale(nFrail, fM * (1.0 + wedgeEps)));
    var nearLen = vLen(nearNrailRaw);
    var farLen  = vLen(farNrailRaw);
    var nearUnitRail = nearLen > 1e-6 ? vScale(nearNrailRaw, 1.0 / nearLen) : [0, 0, -1];
    var farUnitRail  = farLen > 1e-6  ? vScale(farNrailRaw, 1.0 / farLen)   : [0, 0, -1];
    var nearDRail = nearLen > 1e-6 ? scheimRhs / nearLen : focusDistM;
    var farDRail  = farLen > 1e-6  ? scheimRhs / farLen  : focusDistM;

    // Exact bellows-extension-aware parallel DoF bounds: D = (H * Z) / (H +/- (Z - f))
    var hyperfocalM = fM / wedgeEps;
    var curParallelZ = (isParallelStandards && fz > fM + 1e-6) ? (fz * fM) / (fz - fM) : focusDistM;
    var dofNearM = (hyperfocalM * curParallelZ) / (hyperfocalM + Math.max(curParallelZ - fM, 0));
    var dofFarM = (curParallelZ - fM) < hyperfocalM
      ? (hyperfocalM * curParallelZ) / (hyperfocalM - (curParallelZ - fM))
      : Infinity;
    var wedgeTotalAngleDeg = 0;

    if (scheimValid) {
      var unitNrail = vScale(scheimNrail, 1.0 / scheimLen);
      var dRail = scheimRhs / scheimLen;
      scheimNormalWorld = vNorm(m3Vec(Rbase, unitNrail));
      scheimDWorld = vDot(Lw, scheimNormalWorld) + dRail;
      scheimAngleSideDeg = Math.atan2(unitNrail[1], -unitNrail[2]) * RAD2DEG;
      scheimAngleTopDeg = Math.atan2(unitNrail[0], -unitNrail[2]) * RAD2DEG;
      // True non-folding Scheimpflug angle relative to film plane (0 deg iff standards are parallel)
      var cosToFilm = Math.max(-1, Math.min(1, vDot(unitNrail, nFrail)));
      scheimAngleToFilmDeg = isParallelStandards ? 0.0 : Math.acos(cosToFilm) * RAD2DEG;
      // World-space angle of focus plane from vertical (0 deg = vertical, 90 deg = horizontal)
      scheimWorldFromVertDeg = Math.asin(Math.min(1, Math.abs(scheimNormalWorld[1]))) * RAD2DEG;
      // Full angular opening of the wedge between near and far boundary planes
      var cosNF = Math.max(-1, Math.min(1, vDot(nearUnitRail, farUnitRail)));
      wedgeTotalAngleDeg = isParallelStandards ? 0.0 : Math.acos(cosNF) * RAD2DEG;
    }

    // Film plane plumb, yaw & 3D compound roll in World Space
    var filmForwardWorld = rearFwdWorld;
    // Pitch of film plane normal relative to horizon (>0 means top leaned BACK / aimed UP)
    var filmWorldPitchDeg = Math.asin(Math.max(-1, Math.min(1, filmForwardWorld[1]))) * RAD2DEG;
    var filmWorldYawDeg = Math.atan2(filmForwardWorld[0], -filmForwardWorld[2]) * RAD2DEG;
    // Compound 3D roll of film plane around its normal (non-zero under combined pitch + yaw + rear swing)
    var filmWorldRollDeg = Math.atan2(rearRightWorld[1], rearUpWorld[1]) * RAD2DEG;

    // Evaluate Image Circle Coverage at the 4 corners & 4 edge midpoints of the film plane
    // Film corner in physical ground-glass coords (u_phys, v_phys)
    var halfW = Wf * 0.5;
    var halfH = Hf * 0.5;
    var cornersPrint = [
      { name: 'Top-Left',     u: -halfW, v:  halfH },
      { name: 'Top-Right',    u:  halfW, v:  halfH },
      { name: 'Bottom-Left',  u: -halfW, v: -halfH },
      { name: 'Bottom-Right', u:  halfW, v: -halfH }
    ];

    var maxRatio = 0;
    var clippedCorners = [];
    var cornerMetrics = [];
    for (var i = 0; i < cornersPrint.length; i++) {
      var cp = cornersPrint[i];
      var uPhys = -cp.u;
      var vPhys = -cp.v;
      var ray = vNorm([fx + uPhys, fy + vPhys, fz]);
      var cosG = Math.max(-1, Math.min(1, vDot(ray, bLinFilm)));
      var gamma = Math.acos(cosG);
      var ratio = gamma / maxFieldAngleRad;
      if (ratio > maxRatio) maxRatio = ratio;
      if (ratio > 1.0) clippedCorners.push(cp.name);
      cornerMetrics.push({
        name: cp.name,
        uPrintMm: cp.u * 1000,
        vPrintMm: cp.v * 1000,
        gammaDeg: gamma * RAD2DEG,
        ratio: ratio,
        clipped: ratio > 1.0
      });
    }

    // Where does the lens optical axis intersect the film plane (in print coords, mm)?
    // Ray from L in direction bLinFilm intersects z_film = fz at t = fz / bLinFilm[2]
    var axisHitPrintMm = [0, 0];
    if (bLinFilm[2] > 0.1) {
      var tHit = fz / bLinFilm[2];
      var hitUphys = tHit * bLinFilm[0] - fx;
      var hitVphys = tHit * bLinFilm[1] - fy;
      axisHitPrintMm = [-hitUphys * 1000.0, -hitVphys * 1000.0];
    }

    // Effective radius of the image circle projected onto a parallel plane at bellows dist d
    var effectiveRadiusICMm = Math.tan(maxFieldAngleRad) * dMm;

    return {
      spec: CAMERA_SPEC,
      bellowsMm: dMm,
      filmWMm: filmWMm,
      filmHMm: filmHMm,
      Wf: Wf,
      Hf: Hf,
      maxFieldAngleRad: maxFieldAngleRad,
      effectiveRadiusICMm: effectiveRadiusICMm,
      lensWorldPos: Lw,
      rearWorldPos: Fw,
      cameraBasePos: Cw,
      frontBasisWorld: { right: frontRightWorld, up: frontUpWorld, fwd: frontFwdWorld },
      rearBasisWorld:  { right: rearRightWorld,  up: rearUpWorld,  fwd: rearFwdWorld },
      Rbase: Rbase,
      RL: RL,
      RF: RF,
      Lrail: Lrail,
      Frail: Frail,
      aLrail: aLrail,
      bLrail: bLrail,
      nFrail: nFrail,
      filmOffsetInFilm: [fx, fy, fz],
      lensBackAxisInFilm: bLinFilm,
      viewMatrix: viewMatrix,
      projMatrix: projMatrix,
      scheimpflug: {
        valid: scheimValid,
        isParallel: isParallelStandards,
        isVirtualOnly: isVirtualOnly,
        fStop: fStop,
        focusDistanceM: curParallelZ,
        nominalFocusM: focusDistM,
        wedgeEps: wedgeEps,
        normalWorld: scheimNormalWorld,
        dWorld: scheimDWorld,
        rawNormalWorld: scheimRawNormalWorld,
        filmNormalWorld: filmNormalWorld,
        rhs: scheimRhs,
        normalRail: scheimValid ? vScale(scheimNrail, 1.0 / scheimLen) : [0, 0, -1],
        dRail: scheimValid ? scheimRhs / scheimLen : focusDistM,
        rawNormalRail: scheimNrail,
        nearRawRail: nearNrailRaw,
        farRawRail: farNrailRaw,
        nearNormalRail: nearUnitRail,
        nearDRail: nearDRail,
        farNormalRail: farUnitRail,
        farDRail: farDRail,
        dofNearM: dofNearM,
        dofFarM: dofFarM,
        hyperfocalM: hyperfocalM,
        wedgeTotalAngleDeg: wedgeTotalAngleDeg,
        angleSideDeg: scheimAngleSideDeg,
        angleTopDeg: scheimAngleTopDeg,
        angleToFilmDeg: scheimAngleToFilmDeg,
        worldFromVertDeg: scheimWorldFromVertDeg
      },
      telemetry: {
        filmWorldPitchDeg: filmWorldPitchDeg,
        filmWorldYawDeg: filmWorldYawDeg,
        filmWorldRollDeg: filmWorldRollDeg,
        totalBasePitchDeg: totalPitchDeg,
        totalBaseYawDeg: totalYawDeg,
        maxCoverageRatio: maxRatio,
        clippedCorners: clippedCorners,
        cornerMetrics: cornerMetrics,
        axisHitPrintMm: axisHitPrintMm
      }
    };
  }

  global.ViewCameraOptics = {
    SPEC: CAMERA_SPEC,
    compute: computeOptics,
    DEG2RAD: DEG2RAD,
    RAD2DEG: RAD2DEG
  };
})(window);
