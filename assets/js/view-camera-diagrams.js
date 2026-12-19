/* Synchronized 2D Canvas HUD & Live Optical Camera Schematics
 *  1. Ground-glass plumb grid & bezel ticks
 *  2. Side View (Elevation): Rise/Fall, Tilt, Base Pitch, Bellows, Cone & Scheimpflug
 *  3. Top View (Plan): Shift, Swing, Base Yaw, Bellows, Cone & Horizontal Scheimpflug
 *  4. Image Circle Coverage Map: Exact conic-section projection of lens circle onto film plane
 */
(function (global) {
  'use strict';

  var DEG2RAD = Math.PI / 180;

  function setupHiDPI(canvas, logicalW, logicalH) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var targetW = Math.round(logicalW * dpr);
    var targetH = Math.round(logicalH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  // -------------------------------------------------------------------------
  // 1. Viewfinder HUD Overlay (Grid, Center Crosshair, Ground Glass Indicator)
  // -------------------------------------------------------------------------
  function drawHud(canvas, optics, options) {
    var rect = canvas.getBoundingClientRect();
    var w = Math.max(rect.width || 600, 100);
    var h = Math.max(rect.height || 480, 100);
    var ctx = setupHiDPI(canvas, w, h);
    ctx.clearRect(0, 0, w, h);

    if (options.showGrid) {
      var cols = options.portrait ? 4 : 5;
      var rows = options.portrait ? 5 : 4;

      ctx.save();
      // Subtle architectural plumb/level grid lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (var c = 1; c < cols; c++) {
        var x = Math.round((w * c) / cols) + 0.5;
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (var r = 1; r < rows; r++) {
        var y = Math.round((h * r) / rows) + 0.5;
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();

      // Center axes (finer dashed line)
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(Math.round(w * 0.5) + 0.5, 0);
      ctx.lineTo(Math.round(w * 0.5) + 0.5, h);
      ctx.moveTo(0, Math.round(h * 0.5) + 0.5);
      ctx.lineTo(w, Math.round(h * 0.5) + 0.5);
      ctx.stroke();
      ctx.setLineDash([]);

      // Ground-glass center reticle
      var cx = w * 0.5;
      var cy = h * 0.5;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, 7, 0, Math.PI * 2);
      ctx.moveTo(cx - 14, cy);
      ctx.lineTo(cx - 4, cy);
      ctx.moveTo(cx + 4, cy);
      ctx.lineTo(cx + 14, cy);
      ctx.moveTo(cx, cy - 14);
      ctx.lineTo(cx, cy - 4);
      ctx.moveTo(cx, cy + 4);
      ctx.lineTo(cx, cy + 14);
      ctx.stroke();

      // Edge millimeter tick marks along all 4 bezel edges
      var ticksX = options.portrait ? 16 : 20;
      var ticksY = options.portrait ? 20 : 16;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (var ti = 1; ti < ticksX; ti++) {
        var tx = (w * ti) / ticksX;
        var len = ti % 4 === 0 ? 8 : 4;
        ctx.moveTo(tx, h);
        ctx.lineTo(tx, h - len);
        ctx.moveTo(tx, 0);
        ctx.lineTo(tx, len);
      }
      for (var tj = 1; tj < ticksY; tj++) {
        var ty = (h * tj) / ticksY;
        var lenY = tj % 4 === 0 ? 8 : 4;
        ctx.moveTo(0, ty);
        ctx.lineTo(lenY, ty);
        ctx.moveTo(w, ty);
        ctx.lineTo(w - lenY, ty);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Subtle ground-glass inverted indicator pill (adapts to narrow portrait phones)
    if (options.invertGroundGlass) {
      var pillText = w < 210 ? 'INVERTED 180\u00B0' : 'GROUND GLASS \u00B7 INVERTED 180\u00B0';
      var pillW = Math.min(w - 16, w < 210 ? 96 : 178);
      var pillX = 8;
      ctx.save();
      ctx.fillStyle = 'rgba(20, 22, 26, 0.72)';
      ctx.fillRect(pillX, 10, pillW, 22);
      ctx.strokeStyle = 'rgba(243, 196, 120, 0.65)';
      ctx.strokeRect(pillX + 0.5, 10.5, pillW - 1, 21);
      ctx.fillStyle = '#f3c478';
      ctx.font = '600 10px Raleway, Helvetica, Arial, sans-serif';
      ctx.fillText(pillText, pillX + 8, 24.5);
      ctx.restore();
    }
  }

  // Helper to draw pleated bellows between two endpoints pairs (rearTop/Bot, frontTop/Bot)
  function drawBellows(ctx, rt, rb, ft, fb) {
    var pleats = 7;
    ctx.save();
    ctx.fillStyle = 'rgba(42, 46, 54, 0.14)';
    ctx.beginPath();
    ctx.moveTo(rt[0], rt[1]);
    ctx.lineTo(ft[0], ft[1]);
    ctx.lineTo(fb[0], fb[1]);
    ctx.lineTo(rb[0], rb[1]);
    ctx.closePath();
    ctx.fill();

    // Pleat zig-zags top & bottom
    ctx.strokeStyle = '#5a606c';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(rt[0], rt[1]);
    for (var i = 1; i < pleats * 2; i++) {
      var t = i / (pleats * 2);
      var px = rt[0] + (ft[0] - rt[0]) * t;
      var py = rt[1] + (ft[1] - rt[1]) * t;
      var bx = rb[0] + (fb[0] - rb[0]) * t;
      var by = rb[1] + (fb[1] - rb[1]) * t;
      var inset = (i % 2 === 1) ? 0.14 : 0.0;
      ctx.lineTo(px + (bx - px) * inset, py + (by - py) * inset);
    }
    ctx.lineTo(ft[0], ft[1]);

    ctx.moveTo(rb[0], rb[1]);
    for (var j = 1; j < pleats * 2; j++) {
      var t2 = j / (pleats * 2);
      var px2 = rt[0] + (ft[0] - rt[0]) * t2;
      var py2 = rt[1] + (ft[1] - rt[1]) * t2;
      var bx2 = rb[0] + (fb[0] - rb[0]) * t2;
      var by2 = rb[1] + (fb[1] - rb[1]) * t2;
      var inset2 = (j % 2 === 1) ? 0.14 : 0.0;
      ctx.lineTo(bx2 + (px2 - bx2) * inset2, by2 + (py2 - by2) * inset2);
    }
    ctx.lineTo(fb[0], fb[1]);
    ctx.stroke();

    // Subtle vertical pleat ribs
    ctx.strokeStyle = 'rgba(90, 96, 108, 0.28)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (var k = 1; k < pleats; k++) {
      var tk = k / pleats;
      ctx.moveTo(rt[0] + (ft[0] - rt[0]) * tk, rt[1] + (ft[1] - rt[1]) * tk);
      ctx.lineTo(rb[0] + (fb[0] - rb[0]) * tk, rb[1] + (fb[1] - rb[1]) * tk);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Clip a 2D polygon to half-plane a*x + b*y >= c (Sutherland-Hodgman)
  function clipPolyHalfPlane(poly, a, b, c) {
    if (!poly || poly.length === 0) return [];
    var out = [];
    for (var i = 0; i < poly.length; i++) {
      var cur = poly[i];
      var prev = poly[(i + poly.length - 1) % poly.length];
      var dCur = a * cur[0] + b * cur[1] - c;
      var dPrev = a * prev[0] + b * prev[1] - c;
      var curIn = dCur >= 0;
      var prevIn = dPrev >= 0;
      if (curIn !== prevIn) {
        var t = dPrev / (dPrev - dCur);
        out.push([prev[0] + (cur[0] - prev[0]) * t, prev[1] + (cur[1] - prev[1]) * t]);
      }
      if (curIn) out.push(cur);
    }
    return out;
  }

  // Intersect line a*x + b*y = c with rectangle [x0, x1] x [y0, y1] -> returns [pA, pB] or null
  function clipLineRect(a, b, c, x0, x1, y0, y1) {
    var pts = [];
    if (Math.abs(b) > 1e-9) {
      var yL = (c - a * x0) / b;
      if (yL >= y0 - 1e-4 && yL <= y1 + 1e-4) pts.push([x0, yL]);
      var yR = (c - a * x1) / b;
      if (yR >= y0 - 1e-4 && yR <= y1 + 1e-4) pts.push([x1, yR]);
    }
    if (Math.abs(a) > 1e-9) {
      var xB = (c - b * y0) / a;
      if (xB > x0 + 1e-4 && xB < x1 - 1e-4) pts.push([xB, y0]);
      var xT = (c - b * y1) / a;
      if (xT > x0 + 1e-4 && xT < x1 - 1e-4) pts.push([xT, y1]);
    }
    return pts.length >= 2 ? [pts[0], pts[1]] : null;
  }

  // Clip a 2D line segment [pA, pB] to half-plane a*x + b*y >= c
  function clipSegmentHalfPlane(seg, a, b, c) {
    if (!seg) return null;
    var p0 = seg[0];
    var p1 = seg[1];
    var d0 = a * p0[0] + b * p0[1] - c;
    var d1 = a * p1[0] + b * p1[1] - c;
    if (d0 >= 0 && d1 >= 0) return [p0, p1];
    if (d0 < 0 && d1 < 0) return null;
    var t = d0 / (d0 - d1);
    var hit = [p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t];
    return d0 >= 0 ? [p0, hit] : [hit, p1];
  }

  // Draw the exact scaled Scheimpflug Focus Plane & Depth-of-Field Wedge in a 2D schematic view
  // (axisIdx = 1 for Side View Y, axisIdx = 0 for Top View X)
  function drawFocusWedge2D(ctx, optics, toCanvas, lensCoord, axisIdx, W, H, showLabel) {
    var sc = optics.scheimpflug;
    if (!sc) return;

    if (sc.isVirtualOnly) {
      if (showLabel) {
        ctx.save();
        ctx.fillStyle = '#a04238';
        ctx.font = '600 9.5px Raleway, Helvetica, Arial, sans-serif';
        ctx.fillText('FOCUS BEYOND \u221E', W - 108, 18);
        ctx.restore();
      }
      return;
    }
    if (!sc.valid) return;

    // Map nominal focus distance cleanly to zDiag = +195 mm on the right side of the diagram
    var subjScale = 195.0 / Math.max(sc.nominalFocusM || sc.focusDistanceM, 0.25);
    var rhsScaled = sc.rhs * subjScale;

    var nNearFwd = -sc.nearRawRail[2];
    var nNearU   =  sc.nearRawRail[axisIdx];
    var nFarFwd  = -sc.farRawRail[2];
    var nFarU    =  sc.farRawRail[axisIdx];
    var nMidFwd  = -sc.rawNormalRail[2];
    var nMidU    =  sc.rawNormalRail[axisIdx];
    // Real-object half-plane boundary (d_F >= 0, i.e., in front of film-parallel plane through lens)
    var nFilmFwd = -optics.nFrail[2];
    var nFilmU   =  optics.nFrail[axisIdx];

    var x0 = 14, x1 = 620, y0 = -360, y1 = 360;
    var rect = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

    // Clip subject rectangle to real-object side and exact wedge region:
    //   d_F >= 0  AND  N_near . p >= rhsScaled  AND  N_far . p <= rhsScaled
    var wedge = clipPolyHalfPlane(rect, nFilmFwd, nFilmU, 0);
    wedge = clipPolyHalfPlane(wedge, nNearFwd, nNearU, rhsScaled);
    wedge = clipPolyHalfPlane(wedge, -nFarFwd, -nFarU, -rhsScaled);

    ctx.save();
    // Clip drawing cleanly to diagram canvas bounds
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.clip();

    if (wedge.length >= 3) {
      ctx.fillStyle = 'rgba(20, 168, 158, 0.20)';
      ctx.beginPath();
      var p0 = toCanvas(wedge[0][0], lensCoord + wedge[0][1]);
      ctx.moveTo(p0[0], p0[1]);
      for (var i = 1; i < wedge.length; i++) {
        var pi = toCanvas(wedge[i][0], lensCoord + wedge[i][1]);
        ctx.lineTo(pi[0], pi[1]);
      }
      ctx.closePath();
      ctx.fill();
    }

    // Near & Far wedge boundary lines (clipped to real-object half-plane d_F >= 0 so no X-crossing past Hinge!)
    var segNear = clipSegmentHalfPlane(clipLineRect(nNearFwd, nNearU, rhsScaled, x0, x1, y0, y1), nFilmFwd, nFilmU, 0);
    var segFar  = clipSegmentHalfPlane(clipLineRect(nFarFwd,  nFarU,  rhsScaled, x0, x1, y0, y1), nFilmFwd, nFilmU, 0);
    ctx.strokeStyle = 'rgba(14, 138, 132, 0.72)';
    ctx.lineWidth = 1.15;
    if (segNear) {
      var a1 = toCanvas(segNear[0][0], lensCoord + segNear[0][1]);
      var b1 = toCanvas(segNear[1][0], lensCoord + segNear[1][1]);
      ctx.beginPath();
      ctx.moveTo(a1[0], a1[1]);
      ctx.lineTo(b1[0], b1[1]);
      ctx.stroke();
    }
    if (segFar) {
      var a2 = toCanvas(segFar[0][0], lensCoord + segFar[0][1]);
      var b2 = toCanvas(segFar[1][0], lensCoord + segFar[1][1]);
      ctx.beginPath();
      ctx.moveTo(a2[0], a2[1]);
      ctx.lineTo(b2[0], b2[1]);
      ctx.stroke();
    }

    // Center exact Plane of Sharp Focus line (clipped to d_F >= 0)
    var segMid = clipSegmentHalfPlane(clipLineRect(nMidFwd, nMidU, rhsScaled, x0, x1, y0, y1), nFilmFwd, nFilmU, 0);
    if (segMid) {
      var am = toCanvas(segMid[0][0], lensCoord + segMid[0][1]);
      var bm = toCanvas(segMid[1][0], lensCoord + segMid[1][1]);
      ctx.strokeStyle = '#c97b16';
      ctx.lineWidth = 1.9;
      ctx.setLineDash([6, 3]);
      ctx.beginPath();
      ctx.moveTo(am[0], am[1]);
      ctx.lineTo(bm[0], bm[1]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (showLabel) {
      var fStr = sc.fStop % 1 === 0 ? String(sc.fStop) : sc.fStop.toFixed(1);
      ctx.fillStyle = '#0e7c76';
      ctx.font = '600 9.5px Raleway, Helvetica, Arial, sans-serif';
      ctx.fillText('FOCUS WEDGE (f/' + fStr + ')', W - 118, 18);
    }
    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // 2. Side View (Elevation) Schematic — Right = Subject (-Z), Up = +Y
  // -------------------------------------------------------------------------
  function drawSideDiagram(canvas, state, optics) {
    var W = 420;
    var H = 220;
    var ctx = setupHiDPI(canvas, W, H);
    ctx.clearRect(0, 0, W, H);

    // Subtle blueprint grid
    ctx.strokeStyle = '#f0f0ec';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var gx = 20; gx < W; gx += 20) {
      ctx.moveTo(gx + 0.5, 0);
      ctx.lineTo(gx + 0.5, H);
    }
    for (var gy = 20; gy < H; gy += 20) {
      ctx.moveTo(0, gy + 0.5);
      ctx.lineTo(W, gy + 0.5);
    }
    ctx.stroke();

    // Camera center on canvas (left-of-center so light & focus plane extend right toward subject)
    var originX = 165;
    var originY = 104;
    var scale = 0.41; // pixels per millimeter
    var railY = -82;
    var dMm = Math.min(optics.bellowsMm, 185);
    var halfFilm = optics.filmHMm * 0.5;
    var halfLensBoard = 34;

    // Transform rail coords (zFwdMm = -z_rail_mm going right, yMm going up) with basePitch
    var pitchRad = optics.telemetry.totalBasePitchDeg * DEG2RAD;
    var cp = Math.cos(pitchRad);
    var sp = Math.sin(pitchRad);
    // Shift rail center so rail midpoint sits at originX
    var midOffset = dMm * 0.5;

    function toCanvas(zFwdMm, yMm) {
      var lx = zFwdMm + midOffset; // rail local forward offset from midpoint
      var ly = yMm;
      // Rotate by +pitchRad (positive pitch tilts nose UP -> +y)
      var wx = lx * cp - ly * sp;
      var wy = lx * sp + ly * cp;
      return [originX + wx * scale, originY - wy * scale];
    }

    // Monorail bar
    var railA = toCanvas(-dMm - 32, railY);
    var railB = toCanvas(38, railY);
    ctx.strokeStyle = '#8b909a';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(railA[0], railA[1]);
    ctx.lineTo(railB[0], railB[1]);
    ctx.stroke();

    // Tripod pivot block under rail midpoint
    var tripodTop = toCanvas(-midOffset, railY);
    ctx.fillStyle = '#444850';
    ctx.fillRect(tripodTop[0] - 9, tripodTop[1], 18, 10);
    ctx.strokeStyle = '#666b75';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tripodTop[0], tripodTop[1] + 10);
    ctx.lineTo(tripodTop[0] - 18, H - 6);
    ctx.moveTo(tripodTop[0], tripodTop[1] + 10);
    ctx.lineTo(tripodTop[0] + 18, H - 6);
    ctx.stroke();

    // Rear standard endpoints (film center at zFwd = -dMm, y = rearRise)
    var rTilt = state.rearTilt * DEG2RAD;
    // Forward tilt (+rTilt): top leans forward (+zFwd) by +sin(rTilt)
    var rCz = -dMm;
    var rCy = state.rearRise;
    var rTop = toCanvas(rCz + Math.sin(rTilt) * halfFilm, rCy + Math.cos(rTilt) * halfFilm);
    var rBot = toCanvas(rCz - Math.sin(rTilt) * halfFilm, rCy - Math.cos(rTilt) * halfFilm);
    var rMid = toCanvas(rCz, rCy);
    var rRailFoot = toCanvas(rCz, railY);

    // World plumb vertical reference through live rear center
    ctx.save();
    ctx.strokeStyle = 'rgba(41, 95, 189, 0.28)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(rMid[0], 14);
    ctx.lineTo(rMid[0], H - 14);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Front standard endpoints (lens center at zFwd = 0, y = frontRise)
    var fTilt = state.frontTilt * DEG2RAD;
    var fCz = 0;
    var fCy = state.frontRise;
    var fTop = toCanvas(fCz + Math.sin(fTilt) * halfLensBoard, fCy + Math.cos(fTilt) * halfLensBoard);
    var fBot = toCanvas(fCz - Math.sin(fTilt) * halfLensBoard, fCy - Math.cos(fTilt) * halfLensBoard);
    var fMid = toCanvas(fCz, fCy);
    var fRailFoot = toCanvas(fCz, railY);

    // Standard risers connecting to rail
    ctx.strokeStyle = '#a0a5af';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rRailFoot[0], rRailFoot[1]);
    ctx.lineTo(rMid[0], rMid[1]);
    ctx.moveTo(fRailFoot[0], fRailFoot[1]);
    ctx.lineTo(fMid[0], fMid[1]);
    ctx.stroke();

    // Draw Lens Cone of Illumination (backward toward film plane)
    var coneAng = optics.maxFieldAngleRad;
    // Lens backward optical axis in rail (zFwd, y) is (-cos(fTilt), +sin(fTilt))
    var backAxisAng = Math.PI - fTilt; // angle in (zFwd, y) plane: pi = -zFwd, -fTilt moves into +y
    var rayLen = 210;
    var coneUpper = toCanvas(fCz + Math.cos(backAxisAng - coneAng) * rayLen, fCy + Math.sin(backAxisAng - coneAng) * rayLen);
    var coneLower = toCanvas(fCz + Math.cos(backAxisAng + coneAng) * rayLen, fCy + Math.sin(backAxisAng + coneAng) * rayLen);

    ctx.save();
    ctx.fillStyle = 'rgba(41, 95, 189, 0.08)';
    ctx.beginPath();
    ctx.moveTo(fMid[0], fMid[1]);
    ctx.lineTo(coneUpper[0], coneUpper[1]);
    ctx.lineTo(coneLower[0], coneLower[1]);
    ctx.closePath();
    ctx.fill();

    // Optical axis line (both backward to film and forward to subject)
    var optBack = toCanvas(fCz - Math.cos(fTilt) * 195, fCy + Math.sin(fTilt) * 195);
    var optFwd  = toCanvas(fCz + Math.cos(fTilt) * 260, fCy - Math.sin(fTilt) * 260);
    ctx.strokeStyle = 'rgba(41, 95, 189, 0.55)';
    ctx.lineWidth = 1.1;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(optBack[0], optBack[1]);
    ctx.lineTo(optFwd[0], optFwd[1]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Bellows
    drawBellows(ctx, rTop, rBot, fTop, fBot);

    // Exact Scheimpflug Focus Plane & Depth-of-Field Wedge
    drawFocusWedge2D(ctx, optics, toCanvas, fCy, 1, W, H, true);

    // Draw Rear Standard (Film Plane) in bold charcoal + cobalt inner face
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 5;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(rTop[0], rTop[1]);
    ctx.lineTo(rBot[0], rBot[1]);
    ctx.stroke();

    ctx.strokeStyle = '#295fbd';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rTop[0] + 2, rTop[1]);
    ctx.lineTo(rBot[0] + 2, rBot[1]);
    ctx.stroke();

    // Draw Front Standard (Lens Plane) + Lens element barrel
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(fTop[0], fTop[1]);
    ctx.lineTo(fBot[0], fBot[1]);
    ctx.stroke();

    // Stylized lens glass dome on front standard
    var lensOut = toCanvas(fCz + Math.cos(fTilt) * 14, fCy - Math.sin(fTilt) * 14);
    ctx.strokeStyle = '#295fbd';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(fMid[0], fMid[1]);
    ctx.lineTo(lensOut[0], lensOut[1]);
    ctx.stroke();

    // Labels
    ctx.fillStyle = '#555555';
    ctx.font = '600 9.5px Raleway, Helvetica, Arial, sans-serif';
    ctx.fillText('FILM', rTop[0] - 12, Math.max(14, rTop[1] - 8));
    ctx.fillText('LENS', fTop[0] - 12, Math.max(14, fTop[1] - 8));
    ctx.fillStyle = '#888888';
    ctx.fillText('SUBJECT \u2192', W - 64, H - 10);
    ctx.fillText('PLUMB', rMid[0] - 16, H - 10);
  }

  // -------------------------------------------------------------------------
  // 3. Top View (Plan) Schematic — Right = Subject (-Z), Down = +X (RIGHT)
  // -------------------------------------------------------------------------
  function drawTopDiagram(canvas, state, optics) {
    var W = 420;
    var H = 220;
    var ctx = setupHiDPI(canvas, W, H);
    ctx.clearRect(0, 0, W, H);

    // Subtle blueprint grid
    ctx.strokeStyle = '#f0f0ec';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var gx = 20; gx < W; gx += 20) {
      ctx.moveTo(gx + 0.5, 0);
      ctx.lineTo(gx + 0.5, H);
    }
    for (var gy = 20; gy < H; gy += 20) {
      ctx.moveTo(0, gy + 0.5);
      ctx.lineTo(W, gy + 0.5);
    }
    ctx.stroke();

    var originX = 165;
    var originY = 110;
    var scale = 0.44;
    var dMm = Math.min(optics.bellowsMm, 185);
    var halfFilmW = optics.filmWMm * 0.5;
    var halfLensW = 34;
    var midOffset = dMm * 0.5;

    // World forward reference line (Subject straight right)
    ctx.save();
    ctx.strokeStyle = 'rgba(41, 95, 189, 0.20)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(18, originY);
    ctx.lineTo(W - 18, originY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // In top view (facing right toward subject):
    // +zFwd goes RIGHT, +x (camera right) goes DOWN on screen!
    var yawRad = optics.telemetry.totalBaseYawDeg * DEG2RAD;
    var cy = Math.cos(yawRad);
    var sy = Math.sin(yawRad);

    function toCanvas(zFwdMm, xRightMm) {
      var lx = zFwdMm + midOffset;
      var ly = xRightMm; // +xRight goes down (+screenY)
      // Yaw right (+yawRad) rotates forward (+lx) toward right (+ly)
      var wx = lx * cy - ly * sy;
      var wy = lx * sy + ly * cy;
      return [originX + wx * scale, originY + wy * scale];
    }

    // Monorail
    var railA = toCanvas(-dMm - 28, 0);
    var railB = toCanvas(35, 0);
    ctx.strokeStyle = '#9aa0aa';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(railA[0], railA[1]);
    ctx.lineTo(railB[0], railB[1]);
    ctx.stroke();

    // Rear standard (film center at zFwd = -dMm, xRight = rearShift)
    // Swing right (+rearSwing): optical normal turns right (+x), so right edge moves BACK (-zFwd), left edge moves FWD (+zFwd)
    var rSw = state.rearSwing * DEG2RAD;
    var rCz = -dMm;
    var rCx = state.rearShift;
    var rLeft  = toCanvas(rCz + Math.sin(rSw) * halfFilmW, rCx - Math.cos(rSw) * halfFilmW);
    var rRight = toCanvas(rCz - Math.sin(rSw) * halfFilmW, rCx + Math.cos(rSw) * halfFilmW);

    // Front standard (lens center at zFwd = 0, xRight = frontShift)
    var fSw = state.frontSwing * DEG2RAD;
    var fCz = 0;
    var fCx = state.frontShift;
    var fLeft  = toCanvas(fCz + Math.sin(fSw) * halfLensW, fCx - Math.cos(fSw) * halfLensW);
    var fRight = toCanvas(fCz - Math.sin(fSw) * halfLensW, fCx + Math.cos(fSw) * halfLensW);
    var fMid   = toCanvas(fCz, fCx);

    // Lens illumination cone backward toward film
    var coneAng = optics.maxFieldAngleRad;
    // Backward optical axis in (zFwd, xRight) is (-cos(fSw), -sin(fSw))
    var backAng = Math.PI + fSw;
    var rayLen = 210;
    var coneL = toCanvas(fCz + Math.cos(backAng - coneAng) * rayLen, fCx + Math.sin(backAng - coneAng) * rayLen);
    var coneR = toCanvas(fCz + Math.cos(backAng + coneAng) * rayLen, fCx + Math.sin(backAng + coneAng) * rayLen);

    ctx.save();
    ctx.fillStyle = 'rgba(41, 95, 189, 0.08)';
    ctx.beginPath();
    ctx.moveTo(fMid[0], fMid[1]);
    ctx.lineTo(coneL[0], coneL[1]);
    ctx.lineTo(coneR[0], coneR[1]);
    ctx.closePath();
    ctx.fill();

    // Optical axis line
    var optBack = toCanvas(fCz - Math.cos(fSw) * 195, fCx - Math.sin(fSw) * 195);
    var optFwd  = toCanvas(fCz + Math.cos(fSw) * 260, fCx + Math.sin(fSw) * 260);
    ctx.strokeStyle = 'rgba(41, 95, 189, 0.55)';
    ctx.lineWidth = 1.1;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(optBack[0], optBack[1]);
    ctx.lineTo(optFwd[0], optFwd[1]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Bellows
    drawBellows(ctx, rLeft, rRight, fLeft, fRight);

    // Exact Horizontal Scheimpflug Focus Plane & Depth-of-Field Wedge in Top View
    drawFocusWedge2D(ctx, optics, toCanvas, fCx, 0, W, H, false);

    // Rear standard bar
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 5;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(rLeft[0], rLeft[1]);
    ctx.lineTo(rRight[0], rRight[1]);
    ctx.stroke();

    ctx.strokeStyle = '#295fbd';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rLeft[0] + 2, rLeft[1]);
    ctx.lineTo(rRight[0] + 2, rRight[1]);
    ctx.stroke();

    // Front standard bar + lens
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(fLeft[0], fLeft[1]);
    ctx.lineTo(fRight[0], fRight[1]);
    ctx.stroke();

    var lensOut = toCanvas(fCz + Math.cos(fSw) * 14, fCx + Math.sin(fSw) * 14);
    ctx.strokeStyle = '#295fbd';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(fMid[0], fMid[1]);
    ctx.lineTo(lensOut[0], lensOut[1]);
    ctx.stroke();

    ctx.fillStyle = '#555555';
    ctx.font = '600 9.5px Raleway, Helvetica, Arial, sans-serif';
    ctx.fillText('LEFT', 10, 18);
    ctx.fillText('RIGHT', 10, H - 10);
    ctx.fillStyle = '#888888';
    ctx.fillText('SUBJECT \u2192', W - 64, H - 10);
  }

  // -------------------------------------------------------------------------
  // 4. Image Circle Coverage Map (Exact Conic-Section Projection on Film Plane)
  // -------------------------------------------------------------------------
  function drawCoverageMap(canvas, optics, options) {
    var W = 320;
    var H = 220;
    var ctx = setupHiDPI(canvas, W, H);
    ctx.clearRect(0, 0, W, H);

    var cx = W * 0.5;
    var cy = H * 0.5;
    var scale = 0.62; // px per mm on film plane
    var inv = (options && options.invertGroundGlass) ? -1.0 : 1.0;

    // Background axes
    ctx.strokeStyle = '#efefef';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx, 8);
    ctx.lineTo(cx, H - 8);
    ctx.moveTo(8, cy);
    ctx.lineTo(W - 8, cy);
    ctx.stroke();

    // Compute exact conic section of lens cone intersecting the (possibly tilted/swung) film plane!
    var b = optics.lensBackAxisInFilm; // unit vector in Film-Aligned Lens Frame
    var fOff = optics.filmOffsetInFilm;
    var fx = fOff[0], fy = fOff[1], fz = fOff[2];
    var maxAng = optics.maxFieldAngleRad;
    var cosA = Math.cos(maxAng);
    var sinA = Math.sin(maxAng);

    // Orthonormal basis (u, v) perpendicular to b
    var ref = Math.abs(b[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    var ux = ref[1] * b[2] - ref[2] * b[1];
    var uy = ref[2] * b[0] - ref[0] * b[2];
    var uz = ref[0] * b[1] - ref[1] * b[0];
    var uLen = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1;
    ux /= uLen; uy /= uLen; uz /= uLen;
    var vx = b[1] * uz - b[2] * uy;
    var vy = b[2] * ux - b[0] * uz;
    var vz = b[0] * uy - b[1] * ux;

    var samples = [];
    var steps = 180;
    var allValid = true;
    for (var i = 0; i <= steps; i++) {
      var phi = (i / steps) * Math.PI * 2;
      var cp = Math.cos(phi);
      var sp = Math.sin(phi);
      var rx = cosA * b[0] + sinA * (cp * ux + sp * vx);
      var ry = cosA * b[1] + sinA * (cp * uy + sp * vy);
      var rz = cosA * b[2] + sinA * (cp * uz + sp * vz);
      if (rz > 1e-4) {
        var t = fz / rz;
        var uPhysMm = (t * rx - fx) * 1000.0;
        var vPhysMm = (t * ry - fy) * 1000.0;
        var uPlotMm = inv * (-uPhysMm);
        var vPlotMm = inv * (-vPhysMm);
        var sx = Math.max(-4000, Math.min(4000, cx + uPlotMm * scale));
        var sy = Math.max(-4000, Math.min(4000, cy - vPlotMm * scale));
        samples.push([sx, sy]);
      } else {
        allValid = false;
        samples.push(null);
      }
    }

    var clipped = optics.telemetry.clippedCorners.length > 0;
    var fillCol = clipped ? 'rgba(217, 119, 6, 0.11)' : 'rgba(41, 95, 189, 0.10)';
    var strokeCol = clipped ? '#c96a12' : '#295fbd';

    // Draw projected lens Image Circle (handles closed ellipses AND open parabolas/hyperbolas!)
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.clip();

    if (allValid && samples.length > 2) {
      ctx.fillStyle = fillCol;
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(samples[0][0], samples[0][1]);
      for (var j = 1; j < samples.length; j++) {
        ctx.lineTo(samples[j][0], samples[j][1]);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Exact quadratic fill via horizontal span coalescing (zero bogus chords across asymptotes)
      ctx.fillStyle = fillCol;
      var bx = b[0], by = b[1], bz = b[2];
      var fz2 = fz * fz;
      var invScaleM = 1.0 / (scale * 1000.0);
      for (var pyRow = 0; pyRow < H; pyRow++) {
        var vPhys = -inv * ((cy - (pyRow + 0.5)) * invScaleM) + fy;
        var runStart = -1;
        for (var pxCol = 0; pxCol < W; pxCol++) {
          var uPhys = -inv * (((pxCol + 0.5) - cx) * invScaleM) + fx;
          var dotB = uPhys * bx + vPhys * by + fz * bz;
          var inside = false;
          if (dotB > 0) {
            var rLen2 = uPhys * uPhys + vPhys * vPhys + fz2;
            inside = (dotB * dotB) >= (cosA * cosA * rLen2);
          }
          if (inside && runStart < 0) {
            runStart = pxCol;
          } else if (!inside && runStart >= 0) {
            ctx.fillRect(runStart, pyRow, pxCol - runStart, 1);
            runStart = -1;
          }
        }
        if (runStart >= 0) {
          ctx.fillRect(runStart, pyRow, W - runStart, 1);
        }
      }
      // Stroke only contiguous valid arcs (never closePath across skipped asymptote gaps)
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      var penDown = false;
      for (var m = 0; m < samples.length; m++) {
        var pt = samples[m];
        if (pt) {
          if (!penDown) {
            ctx.moveTo(pt[0], pt[1]);
            penDown = true;
          } else {
            ctx.lineTo(pt[0], pt[1]);
          }
        } else {
          penDown = false;
        }
      }
      ctx.stroke();
    }
    ctx.restore();

    // Draw lens optical axis crosshair on film plane (matches upright print or 180 deg inverted glass)
    var axX = cx + (inv * optics.telemetry.axisHitPrintMm[0]) * scale;
    var axY = cy - (inv * optics.telemetry.axisHitPrintMm[1]) * scale;
    ctx.save();
    ctx.strokeStyle = '#295fbd';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(axX - 6, axY);
    ctx.lineTo(axX + 6, axY);
    ctx.moveTo(axX, axY - 6);
    ctx.lineTo(axX, axY + 6);
    ctx.stroke();
    ctx.restore();

    // Draw 4x5 Film Frame centered at (cx, cy)
    var fw = optics.filmWMm * scale;
    var fh = optics.filmHMm * scale;
    ctx.save();
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 2;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.fillRect(cx - fw * 0.5, cy - fh * 0.5, fw, fh);
    ctx.strokeRect(cx - fw * 0.5, cy - fh * 0.5, fw, fh);

    // Highlight any clipped film corners
    var cm = optics.telemetry.cornerMetrics;
    for (var k = 0; k < cm.length; k++) {
      var c = cm[k];
      var px = cx + (inv * c.uPrintMm) * scale;
      var py = cy - (inv * c.vPrintMm) * scale;
      ctx.beginPath();
      ctx.arc(px, py, c.clipped ? 4.2 : 2.2, 0, Math.PI * 2);
      ctx.fillStyle = c.clipped ? '#c8332b' : '#222222';
      ctx.fill();
    }
    ctx.restore();

    // Legend labels
    ctx.fillStyle = '#555555';
    ctx.font = '600 9.5px Raleway, Helvetica, Arial, sans-serif';
    ctx.fillText('4\u00D75 FILM', cx - 22, cy + 3);
    var orientLabel = inv < 0 ? 'GROUND GLASS 180\u00B0' : 'UPRIGHT PRINT';
    ctx.textAlign = 'right';
    ctx.fillStyle = inv < 0 ? '#a86209' : '#595959';
    ctx.fillText(orientLabel, W - 8, 15);
    ctx.textAlign = 'left';
    ctx.fillStyle = clipped ? '#c8332b' : '#295fbd';
    ctx.fillText(clipped ? 'CORNER VIGNETTING' : 'FULL COVERAGE', 10, H - 9);
  }

  global.ViewCameraDiagrams = {
    drawHud: drawHud,
    drawSide: drawSideDiagram,
    drawTop: drawTopDiagram,
    drawCoverage: drawCoverageMap
  };
})(window);
