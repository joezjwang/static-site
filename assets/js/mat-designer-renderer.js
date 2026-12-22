/* Mat Board Designer — Canvas Renderer & Printable SVG Blueprint Generator
 * Draws:
 *   1. Front Gallery Preview (frame moulding, archival mat, 4/8-ply bevel, print, overlays)
 *   2. Mirrored Back-of-Mat Cutting Blueprint (face-down layout, corner plunges, stop-bar guides)
 *   3. Crisp ink-friendly SVG Back-of-Mat Blueprint for the 1-page printable Cut Sheet
 */
(function (root) {
  'use strict';

  var M = root.MatDesignerMath;
  var sampleCache = {};

  function getMatColor(id) {
    return M.getPresetById(M.MAT_COLORS, id) || M.MAT_COLORS[1];
  }

  function getFrameStyle(id) {
    return M.getPresetById(M.FRAME_STYLES, id) || M.FRAME_STYLES[0];
  }

  function formatShort(mm, state) {
    return M.formatValue(mm, state.unit, { unsnapped: !state.snap }).short;
  }

  /* -----------------------------------------------------------------------
   * Procedural Silver-Gelatin B&W Sample Prints (offscreen canvas, cached)
   * ----------------------------------------------------------------------- */
  function createSamplePrint(id) {
    if (sampleCache[id]) return sampleCache[id];

    var w = 960;
    var h = 768;
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    var ctx = c.getContext('2d');

    if (id === 'architecture') {
      // High-contrast architectural stonework facade & diagonal light shaft
      var bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#1e1f21');
      bg.addColorStop(0.55, '#3b3d40');
      bg.addColorStop(1, '#141516');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Sunlit upper plane
      ctx.fillStyle = '#d8d5ce';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w * 0.62, 0);
      ctx.lineTo(w * 0.34, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      // Subtle architectural concrete bands
      ctx.strokeStyle = 'rgba(30, 30, 30, 0.22)';
      ctx.lineWidth = 2;
      for (var y = 60; y < h; y += 72) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Recessed colonnade arches
      for (var i = 0; i < 4; i++) {
        var ax = 120 + i * 205;
        var aw = 122;
        var ay = 190;
        var ah = 460;
        ctx.fillStyle = i < 2 ? '#2c2d30' : '#0f1011';
        ctx.fillRect(ax, ay, aw, ah);
        ctx.beginPath();
        ctx.arc(ax + aw / 2, ay, aw / 2, Math.PI, 0, false);
        ctx.fill();

        // Inner highlight lip on arch
        ctx.strokeStyle = i < 2 ? 'rgba(245, 243, 238, 0.45)' : 'rgba(200, 200, 195, 0.22)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(ax + aw, ay + ah);
        ctx.lineTo(ax + aw, ay);
        ctx.arc(ax + aw / 2, ay, aw / 2, 0, Math.PI, true);
        ctx.stroke();
      }

      // Floor reflection band
      var floorGrad = ctx.createLinearGradient(0, 640, 0, h);
      floorGrad.addColorStop(0, '#5a5b5e');
      floorGrad.addColorStop(1, '#1d1e20');
      ctx.fillStyle = floorGrad;
      ctx.fillRect(0, 645, w, h - 645);

      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.5;
      for (var k = -2; k < 10; k++) {
        ctx.beginPath();
        ctx.moveTo(w * 0.48 + k * 65, 645);
        ctx.lineTo(w * 0.48 + k * 145, h);
        ctx.stroke();
      }
    } else if (id === 'minimal') {
      // Minimalist high-key silver gelatin seascape horizon + solitary post
      var sky = ctx.createLinearGradient(0, 0, 0, h * 0.56);
      sky.addColorStop(0, '#d2d3d0');
      sky.addColorStop(0.65, '#ebece9');
      sky.addColorStop(1, '#f4f4f1');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h * 0.56);

      var sea = ctx.createLinearGradient(0, h * 0.56, 0, h);
      sea.addColorStop(0, '#c8cac7');
      sea.addColorStop(0.22, '#dde0dc');
      sea.addColorStop(0.75, '#a8aca9');
      sea.addColorStop(1, '#7a7e7b');
      ctx.fillStyle = sea;
      ctx.fillRect(0, h * 0.56, w, h * 0.44);

      // Soft horizon mist line
      var mist = ctx.createLinearGradient(0, h * 0.52, 0, h * 0.62);
      mist.addColorStop(0, 'rgba(244,244,241,0)');
      mist.addColorStop(0.5, 'rgba(244,244,241,0.85)');
      mist.addColorStop(1, 'rgba(244,244,241,0)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, h * 0.52, w, h * 0.1);

      // Three minimalist wooden pilings fading into mist
      var posts = [
        { x: w * 0.34, top: h * 0.49, bot: h * 0.69, pw: 12, tone: '#222325' },
        { x: w * 0.42, top: h * 0.515, bot: h * 0.66, pw: 9, tone: '#444649' },
        { x: w * 0.49, top: h * 0.535, bot: h * 0.64, pw: 6, tone: '#6c6f72' }
      ];
      posts.forEach(function (p) {
        // Reflection
        var refGrad = ctx.createLinearGradient(0, p.bot - 6, 0, p.bot + (p.bot - p.top) * 0.7);
        refGrad.addColorStop(0, 'rgba(35,36,38,0.42)');
        refGrad.addColorStop(1, 'rgba(35,36,38,0)');
        ctx.fillStyle = refGrad;
        ctx.fillRect(p.x - p.pw / 2, p.bot - 4, p.pw, (p.bot - p.top) * 0.7);
        // Post
        ctx.fillStyle = p.tone;
        ctx.fillRect(p.x - p.pw / 2, p.top, p.pw, p.bot - p.top);
      });

      // Soft long-exposure water sheen
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 2;
      for (var r = 0; r < 14; r++) {
        var ry = h * 0.62 + r * 20;
        ctx.beginPath();
        ctx.moveTo(w * 0.08 + (r % 3) * 50, ry);
        ctx.lineTo(w * 0.88 - (r % 2) * 80, ry);
        ctx.stroke();
      }
    } else {
      // 'alpine': Classic misty mountain ridge & calm lake reflection (rich tonal scale)
      var skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.62);
      skyGrad.addColorStop(0, '#1e2022');
      skyGrad.addColorStop(0.28, '#474a4e');
      skyGrad.addColorStop(0.62, '#a8abae');
      skyGrad.addColorStop(1, '#e6e7e5');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h * 0.64);

      // Soft high cloud veil
      var sunGlow = ctx.createRadialGradient(w * 0.66, h * 0.32, 10, w * 0.66, h * 0.32, w * 0.48);
      sunGlow.addColorStop(0, 'rgba(252,252,248,0.68)');
      sunGlow.addColorStop(0.5, 'rgba(235,235,230,0.24)');
      sunGlow.addColorStop(1, 'rgba(235,235,230,0)');
      ctx.fillStyle = sunGlow;
      ctx.fillRect(0, 0, w, h * 0.64);

      function drawRidge(points, fill) {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.moveTo(0, h * 0.64);
        for (var i = 0; i < points.length; i++) {
          ctx.lineTo(points[i][0] * w, points[i][1] * h);
        }
        ctx.lineTo(w, h * 0.64);
        ctx.closePath();
        ctx.fill();
      }

      // Distant atmospheric peak
      drawRidge([
        [0, 0.45], [0.14, 0.38], [0.27, 0.41], [0.42, 0.27],
        [0.54, 0.34], [0.68, 0.21], [0.82, 0.31], [0.93, 0.28], [1, 0.35]
      ], '#8c9094');

      // Snow ridge highlight
      ctx.fillStyle = 'rgba(244,244,240,0.34)';
      ctx.beginPath();
      ctx.moveTo(0.68 * w, 0.21 * h);
      ctx.lineTo(0.74 * w, 0.27 * h);
      ctx.lineTo(0.69 * w, 0.35 * h);
      ctx.lineTo(0.64 * w, 0.29 * h);
      ctx.closePath();
      ctx.fill();

      // Mist veil between ranges
      var veil = ctx.createLinearGradient(0, h * 0.36, 0, h * 0.56);
      veil.addColorStop(0, 'rgba(236,237,235,0)');
      veil.addColorStop(0.55, 'rgba(236,237,235,0.48)');
      veil.addColorStop(1, 'rgba(236,237,235,0)');
      ctx.fillStyle = veil;
      ctx.fillRect(0, h * 0.36, w, h * 0.2);

      // Midground dark massif
      drawRidge([
        [0, 0.42], [0.12, 0.33], [0.24, 0.39], [0.36, 0.34],
        [0.50, 0.47], [0.62, 0.43], [0.76, 0.49], [0.89, 0.40], [1, 0.44]
      ], '#343638');

      // Near shoreline silhouette
      drawRidge([
        [0, 0.53], [0.16, 0.50], [0.28, 0.56], [0.46, 0.60],
        [0.64, 0.58], [0.84, 0.54], [1, 0.51]
      ], '#18191b');

      // Still alpine lake with inverted reflection
      var lake = ctx.createLinearGradient(0, h * 0.63, 0, h);
      lake.addColorStop(0, '#cfd1d0');
      lake.addColorStop(0.28, '#939698');
      lake.addColorStop(0.68, '#393b3e');
      lake.addColorStop(1, '#121314');
      ctx.fillStyle = lake;
      ctx.fillRect(0, h * 0.63, w, h * 0.37);

      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = '#252729';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.63);
      ctx.lineTo(0.16 * w, h * 0.77);
      ctx.lineTo(0.28 * w, h * 0.71);
      ctx.lineTo(0.46 * w, h * 0.67);
      ctx.lineTo(0.68 * w, h * 0.85);
      ctx.lineTo(0.89 * w, h * 0.79);
      ctx.lineTo(w, h * 0.74);
      ctx.lineTo(w, h * 0.63);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Fine water ripples
      ctx.strokeStyle = 'rgba(248,248,245,0.22)';
      ctx.lineWidth = 1.5;
      for (var n = 0; n < 18; n++) {
        var ly = h * 0.655 + n * 15;
        ctx.beginPath();
        ctx.moveTo(w * (0.12 + (n % 4) * 0.07), ly);
        ctx.lineTo(w * (0.86 - (n % 3) * 0.09), ly);
        ctx.stroke();
      }
    }

    // Subtle film grain overlay
    var imgData = ctx.getImageData(0, 0, w, h);
    var d = imgData.data;
    var seed = 1337;
    for (var p = 0; p < d.length; p += 4) {
      seed = (seed * 16807) % 2147483647;
      var grain = ((seed & 255) - 128) * 0.045;
      d[p] = Math.max(0, Math.min(255, d[p] + grain));
      d[p + 1] = Math.max(0, Math.min(255, d[p + 1] + grain));
      d[p + 2] = Math.max(0, Math.min(255, d[p + 2] + grain));
    }
    ctx.putImageData(imgData, 0, 0);

    sampleCache[id] = c;
    return c;
  }

  function setupCanvasHiDPI(canvas) {
    var rect = canvas.getBoundingClientRect();
    var cssW = Math.max(240, Math.round(rect.width || canvas.width || 720));
    var cssH = Math.max(200, Math.round(rect.height || canvas.height || 520));
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: cssW, h: cssH };
  }

  function drawPill(ctx, text, cx, cy, opts) {
    var o = opts || {};
    ctx.save();
    ctx.font = o.font || '600 10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    var tw = ctx.measureText(text).width;
    var padX = o.padX != null ? o.padX : 5;
    var ph = o.height || 17;
    var pw = tw + padX * 2;
    ctx.fillStyle = o.bg || 'rgba(255, 255, 255, 0.94)';
    ctx.strokeStyle = o.border || 'rgba(41, 95, 189, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(cx - pw / 2, cy - ph / 2, pw, ph, 2);
    } else {
      ctx.rect(cx - pw / 2, cy - ph / 2, pw, ph);
    }
    ctx.fill();
    if (o.border !== 'none') ctx.stroke();
    ctx.fillStyle = o.color || '#1c3f7a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cx, cy + 0.5);
    ctx.restore();
  }

  function drawArrowHead(ctx, x, y, angle, size, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-size, -size * 0.5);
    ctx.lineTo(-size, size * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawRotatedPill(ctx, text, cx, cy, opts) {
    var o = opts || {};
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-Math.PI / 2);
    drawPill(ctx, text, 0, 0, o);
    ctx.restore();
  }

  function drawDimLine(ctx, x1, y1, x2, y2, label, opts) {
    var o = opts || {};
    var color = o.color || '#295fbd';
    var angle = Math.atan2(y2 - y1, x2 - x1);
    var dist = Math.hypot(x2 - x1, y2 - y1);

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = o.lineWidth || 1.25;
    if (o.dash) ctx.setLineDash(o.dash);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);

    if (dist > 14 && !o.noArrows) {
      drawArrowHead(ctx, x1, y1, angle + Math.PI, 5.5, color);
      drawArrowHead(ctx, x2, y2, angle, 5.5, color);
    }
    ctx.restore();

    if (label) {
      var mx = (x1 + x2) / 2 + (o.labelDx || 0);
      var my = (y1 + y2) / 2 + (o.labelDy || 0);
      drawPill(ctx, label, mx, my, {
        bg: o.pillBg || 'rgba(255,255,255,0.95)',
        border: o.pillBorder || color,
        color: o.pillColor || color,
        font: o.font
      });
    }
  }

  function drawImageFitted(ctx, src, dx, dy, dw, dh, fitMode) {
    var sw = src.naturalWidth || src.width;
    var sh = src.naturalHeight || src.height;
    if (!sw || !sh || dw <= 0 || dh <= 0) return;

    var srcRatio = sw / sh;
    var dstRatio = dw / dh;

    if (fitMode === 'contain') {
      var rw, rh, rx, ry;
      if (srcRatio > dstRatio) {
        rw = dw;
        rh = dw / srcRatio;
        rx = dx;
        ry = dy + (dh - rh) / 2;
      } else {
        rh = dh;
        rw = dh * srcRatio;
        rx = dx + (dw - rw) / 2;
        ry = dy;
      }
      ctx.drawImage(src, rx, ry, rw, rh);
    } else {
      // cover crop
      var sx, sy, cw, ch;
      if (srcRatio > dstRatio) {
        ch = sh;
        cw = sh * dstRatio;
        sx = (sw - cw) / 2;
        sy = 0;
      } else {
        cw = sw;
        ch = sw / dstRatio;
        sx = 0;
        sy = (sh - ch) / 2;
      }
      ctx.drawImage(src, sx, sy, cw, ch, dx, dy, dw, dh);
    }
  }

  function resolveScaleRef(state) {
    var ref = M.getPresetById(M.SCALE_REFS || [], state.scaleRef);
    if (!ref || ref.id === 'none') return null;
    if (ref.id === 'paper-sheet') {
      var useIn = state.unit === 'in';
      return {
        id: ref.id,
        label: useIn ? 'LETTER SHEET' : 'A4 SHEET',
        subLabel: useIn ? '8 1/2" × 11"' : '210 × 297 mm',
        w: useIn ? ref.wIn : ref.w,
        h: useIn ? ref.hIn : ref.h
      };
    }
    var sub = state.unit === 'in'
      ? (M.formatInchesFraction(ref.w / M.MM_PER_IN, 16) + ' × ' + M.formatInchesFraction(ref.h / M.MM_PER_IN, 16))
      : (M.roundTo(ref.w, 1) + ' × ' + M.roundTo(ref.h, 1) + ' mm');
    return {
      id: ref.id,
      label: ref.label.toUpperCase(),
      subLabel: sub,
      w: ref.w,
      h: ref.h
    };
  }

  function setupCanvasWithScale(canvas, opts) {
    var o = opts || {};
    var parent = canvas.parentElement;
    var viewW = Math.max(240, Math.round((parent && parent.clientWidth) || canvas.getBoundingClientRect().width || 720));
    var viewH = Math.max(185, Math.round((parent && parent.clientHeight) || canvas.getBoundingClientRect().height || 520));

    var cssW = viewW;
    var cssH = viewH;

    if (o.actualMode && o.desiredW && o.desiredH) {
      cssW = Math.min(4800, Math.max(viewW, Math.ceil(o.desiredW)));
      cssH = Math.min(4800, Math.max(viewH, Math.ceil(o.desiredH)));
      canvas.style.width = cssW + 'px';
      canvas.style.height = cssH + 'px';
    } else {
      canvas.style.width = '';
      canvas.style.height = '';
    }

    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (cssW * dpr > 4096 || cssH * dpr > 4096) {
      dpr = 1;
    }
    var bw = Math.round(cssW * dpr);
    var bh = Math.round(cssH * dpr);
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: cssW, h: cssH, viewW: viewW, viewH: viewH };
  }

  function drawRoundedRectPath(ctx, x, y, w, h, r) {
    var rad = Math.max(0, Math.min(r, w / 2, h / 2));
    if (ctx.roundRect) {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, rad);
      return;
    }
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function drawScaleRefObject(ctx, ref, x, y, scale, compact) {
    var rw = ref.w * scale;
    var rh = ref.h * scale;
    if (rw < 4 || rh < 4) return;

    ctx.save();
    // Subtle realistic shadow on gallery wall
    ctx.shadowColor = 'rgba(0,0,0,0.22)';
    ctx.shadowBlur = Math.max(4, Math.min(14, scale * 10));
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = Math.max(2, Math.min(6, scale * 4));

    if (ref.id === 'credit-card') {
      var cr = Math.max(1.5, 3.2 * scale);
      var cg = ctx.createLinearGradient(x, y, x + rw, y + rh);
      cg.addColorStop(0, '#2a374b');
      cg.addColorStop(1, '#18212f');
      drawRoundedRectPath(ctx, x, y, rw, rh, cr);
      ctx.fillStyle = cg;
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = Math.max(0.6, 0.5 * scale);
      ctx.stroke();

      // Gold EMV chip
      var chX = x + rw * 0.14;
      var chY = y + rh * 0.36;
      var chW = rw * 0.15;
      var chH = rh * 0.21;
      drawRoundedRectPath(ctx, chX, chY, chW, chH, Math.max(1, 1.2 * scale));
      ctx.fillStyle = '#d9be72';
      ctx.fill();
      // Subtle stripe lines
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      ctx.fillRect(x + rw * 0.14, y + rh * 0.71, rw * 0.62, Math.max(1, rh * 0.055));
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect(x + rw * 0.14, y + rh * 0.81, rw * 0.36, Math.max(0.8, rh * 0.04));
      // Accent circle mark
      ctx.fillStyle = 'rgba(229, 98, 69, 0.85)';
      ctx.beginPath();
      ctx.arc(x + rw * 0.8, y + rh * 0.78, Math.max(1.2, rw * 0.065), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(244, 179, 64, 0.85)';
      ctx.beginPath();
      ctx.arc(x + rw * 0.86, y + rh * 0.78, Math.max(1.2, rw * 0.065), 0, Math.PI * 2);
      ctx.fill();
    } else if (ref.id === 'film-35mm') {
      // 135 cassette body (~80% of total height, ~80% width, leader tab protruding right)
      var canW = rw * 0.78;
      var canTop = y + rh * 0.12;
      var canH = rh * 0.85;
      var capH = Math.max(2, canH * 0.09);

      // Film leader tab sticking out right
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#5a3a21';
      ctx.beginPath();
      ctx.moveTo(x + canW * 0.9, canTop + canH * 0.18);
      ctx.lineTo(x + rw, canTop + canH * 0.24);
      ctx.lineTo(x + rw, canTop + canH * 0.72);
      ctx.lineTo(x + canW * 0.9, canTop + canH * 0.78);
      ctx.closePath();
      ctx.fill();

      // Top spool knob
      ctx.fillStyle = '#252628';
      ctx.fillRect(x + canW * 0.34, y, canW * 0.32, rh * 0.14);

      // Main cylindrical body with subtle highlight
      var fg = ctx.createLinearGradient(x, 0, x + canW, 0);
      fg.addColorStop(0, '#c49621');
      fg.addColorStop(0.28, '#e8bc3c');
      fg.addColorStop(0.6, '#232426');
      fg.addColorStop(1, '#121314');
      ctx.fillStyle = fg;
      ctx.fillRect(x, canTop, canW, canH);

      // Black end caps
      ctx.fillStyle = '#141517';
      ctx.fillRect(x - 0.5, canTop, canW + 1, capH);
      ctx.fillRect(x - 0.5, canTop + canH - capH, canW + 1, capH);
      ctx.strokeStyle = 'rgba(0,0,0,0.3)';
      ctx.lineWidth = 0.7;
      ctx.strokeRect(x, canTop, canW, canH);
    } else if (ref.id === 'smartphone') {
      var sr = Math.max(2, 9 * scale);
      drawRoundedRectPath(ctx, x, y, rw, rh, sr);
      ctx.fillStyle = '#1d1e21';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = '#55585f';
      ctx.lineWidth = Math.max(0.8, 0.8 * scale);
      ctx.stroke();

      var bz = Math.max(1.2, 2.8 * scale);
      var sg = ctx.createLinearGradient(x, y, x + rw, y + rh);
      sg.addColorStop(0, '#2e3848');
      sg.addColorStop(0.45, '#19212c');
      sg.addColorStop(1, '#263140');
      drawRoundedRectPath(ctx, x + bz, y + bz, Math.max(1, rw - bz * 2), Math.max(1, rh - bz * 2), Math.max(1, sr - bz * 0.7));
      ctx.fillStyle = sg;
      ctx.fill();

      // Dynamic island / earpiece pill
      ctx.fillStyle = '#0e0f11';
      drawRoundedRectPath(ctx, x + rw * 0.34, y + bz + Math.max(1.5, rh * 0.02), rw * 0.32, Math.max(1.5, rh * 0.03), 4);
      ctx.fill();
    } else if (ref.id === 'soda-can') {
      var rimH = Math.max(2, rh * 0.055);
      var bodyG = ctx.createLinearGradient(x, 0, x + rw, 0);
      bodyG.addColorStop(0, '#8d9297');
      bodyG.addColorStop(0.28, '#e3e6e8');
      bodyG.addColorStop(0.65, '#aeb3b8');
      bodyG.addColorStop(1, '#6f7479');
      drawRoundedRectPath(ctx, x, y + rimH * 0.6, rw, rh - rimH * 0.6, Math.max(1.5, 4 * scale));
      ctx.fillStyle = bodyG;
      ctx.fill();
      ctx.shadowColor = 'transparent';
      // Accent band
      ctx.fillStyle = '#9f2a2a';
      ctx.fillRect(x, y + rh * 0.28, rw, rh * 0.44);
      // Top silver rim
      ctx.fillStyle = '#d8dbde';
      ctx.fillRect(x + rw * 0.08, y, rw * 0.84, rimH);
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 0.7;
      ctx.strokeRect(x + rw * 0.08, y, rw * 0.84, rimH);
    } else if (ref.id === 'paper-sheet') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y, rw, rh);
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = 'rgba(0,0,0,0.2)';
      ctx.lineWidth = 0.9;
      ctx.strokeRect(x, y, rw, rh);
      // Faint document header bars inside sheet
      if (rw > 26 && rh > 34) {
        ctx.fillStyle = '#c5c7cb';
        ctx.fillRect(x + rw * 0.14, y + rh * 0.12, rw * 0.5, Math.max(1.5, rh * 0.025));
        ctx.fillStyle = '#e0e2e5';
        for (var ln = 0; ln < 5; ln++) {
          ctx.fillRect(x + rw * 0.14, y + rh * (0.22 + ln * 0.07), rw * (ln === 4 ? 0.45 : 0.72), Math.max(1, rh * 0.015));
        }
        ctx.fillStyle = '#555555';
        ctx.font = '600 ' + Math.max(7, Math.min(11, rw * 0.14)) + 'px Raleway, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(stateUnitLabel(ref.label), x + rw / 2, y + rh - Math.max(4, rh * 0.06));
      }
    }
    ctx.restore();

    // Clean caption directly under reference object
    ctx.save();
    var capY = y + rh + 6;
    ctx.fillStyle = '#444444';
    ctx.font = (compact ? '600 7.5px' : '600 8.5px') + ' Raleway, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(ref.label, x + rw / 2, capY);
    if (!compact || rw > 34) {
      ctx.fillStyle = '#666666';
      ctx.font = (compact ? '500 7.5px' : '500 8.5px') + ' ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillText(ref.subLabel, x + rw / 2, capY + (compact ? 9 : 11));
    }
    ctx.restore();
  }

  function stateUnitLabel(lbl) {
    return lbl.replace(' SHEET', '');
  }

  /* -----------------------------------------------------------------------
   * 1. Front Gallery Preview
   * ----------------------------------------------------------------------- */
  function renderFront(canvas, state, calc, uploadedImg, renderOpts) {
    var ro = renderOpts || {};
    var monitorPpi = Math.max(40, Math.min(300, Number(ro.monitorPpi || state.monitorPpi || 96)));
    var pxPerMm = monitorPpi / M.MM_PER_IN;
    var actualMode = ro.scaleMode === 'actual';

    var frame = getFrameStyle(state.frameStyle);
    var mat = getMatColor(state.matColor);
    var ref = resolveScaleRef(state);

    var outerW = calc.mm.outerW;
    var outerH = calc.mm.outerH;
    var rabbetMm = calc.mm.rabbet;
    var hasFrame = frame.widthMm > 0;
    var ghostFrame = !hasFrame && state.showRabbet && rabbetMm > 0;
    var faceWidthMm = hasFrame ? frame.widthMm : (ghostFrame ? 16 : 0);
    // Physical frame overhangs outside the mat edge by (faceWidth - rabbet)
    var overhangMm = faceWidthMm > 0 ? Math.max(0, faceWidthMm - rabbetMm) : 0;
    var totalMmW = outerW + overhangMm * 2;
    var totalMmH = outerH + overhangMm * 2;

    var refGapMm = ref ? Math.max(36, totalMmW * 0.09) : 0;
    var refRightPadMm = ref ? 20 : 0;

    var parent = canvas.parentElement;
    var approxW = (parent && parent.clientWidth) || 720;
    var compact = !actualMode && approxW < 480;

    var sidePad = state.showDimensions ? (compact ? 58 : 92) : (compact ? 20 : 34);
    var topPad = state.showDimensions ? (compact ? 38 : 46) : (compact ? 18 : 30);
    var botPad = ref ? (compact ? 30 : 36) : (state.showDimensions ? (compact ? 24 : 32) : (compact ? 18 : 30));

    // Pre-calculate scale and required bitmap dimensions for 1:1 Actual mode
    var desiredW = 0;
    var desiredH = 0;
    if (actualMode) {
      var physGroupMmW = totalMmW + (ref ? (refGapMm + ref.w + refRightPadMm) : 0);
      var physGroupMmH = Math.max(totalMmH, ref ? ref.h : 0);
      desiredW = physGroupMmW * pxPerMm + sidePad * 2;
      desiredH = physGroupMmH * pxPerMm + topPad + botPad;
    }

    var setup = setupCanvasWithScale(canvas, { actualMode: actualMode, desiredW: desiredW, desiredH: desiredH });
    var ctx = setup.ctx;
    var W = setup.w;
    var H = setup.h;

    // Gallery wall background
    var wall = ctx.createLinearGradient(0, 0, 0, H);
    wall.addColorStop(0, '#f0eee9');
    wall.addColorStop(1, '#e6e3dc');
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, W, H);

    var scale;
    var refGapPx = 0;
    var refPxW = 0;
    var refPxH = 0;
    var minGapPxForPill = state.showDimensions ? (compact ? 62 : 76) : 20;

    if (actualMode) {
      scale = pxPerMm;
      if (ref) {
        refGapPx = Math.max(minGapPxForPill, refGapMm * scale);
        refPxW = ref.w * scale;
        refPxH = ref.h * scale;
      }
    } else {
      var availW = Math.max(80, W - sidePad * 2);
      var availH = Math.max(80, H - topPad - botPad);
      var groupMmW = totalMmW + (ref ? (refGapMm + ref.w) : 0);
      var groupMmH = Math.max(totalMmH, ref ? ref.h : 0);
      scale = Math.min(availW / groupMmW, availH / groupMmH);

      if (ref) {
        refGapPx = Math.max(minGapPxForPill, refGapMm * scale);
        // Ensure combined group still fits cleanly inside availW after enforcing pill clearance
        var neededW = totalMmW * scale + refGapPx + ref.w * scale;
        if (neededW > availW) {
          scale = Math.max(0.05, (availW - refGapPx) / (totalMmW + ref.w));
        }
        refPxW = ref.w * scale;
        refPxH = ref.h * scale;
      }
    }

    var matPxW = outerW * scale;
    var matPxH = outerH * scale;
    var rPx = rabbetMm * scale;
    var framePx = faceWidthMm > 0 ? Math.max(rPx + 3, faceWidthMm * scale) : 0;
    var overhangPx = faceWidthMm > 0 ? Math.max(0, framePx - rPx) : 0;
    var totalPxW = matPxW + overhangPx * 2;
    var totalPxH = matPxH + overhangPx * 2;

    var combinedPxW = totalPxW + (ref ? (refGapPx + refPxW) : 0);
    var fx = (W - combinedPxW) / 2;
    var groupH = Math.max(totalPxH, refPxH);
    var fy = topPad + (Math.max(groupH, H - topPad - botPad) - totalPxH) / 2;
    if (actualMode) {
      fy = topPad + Math.max(0, (H - topPad - botPad - totalPxH) / 2);
    }
    var mx = fx + overhangPx;
    var my = fy + overhangPx;
    var sightX = mx + rPx;
    var sightY = my + rPx;
    var sightW = Math.max(0, matPxW - rPx * 2);
    var sightH = Math.max(0, matPxH - rPx * 2);

    // Wall drop shadow behind frame (or mat if frameless)
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.24)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 9;
    ctx.fillStyle = hasFrame ? frame.outer : mat.hex;
    if (hasFrame) {
      ctx.fillRect(fx, fy, totalPxW, totalPxH);
    } else {
      ctx.fillRect(mx, my, matPxW, matPxH);
    }
    ctx.restore();

    // Full mat board surface (drawn underneath frame moulding so rabbet physically covers outer edge!)
    ctx.fillStyle = mat.hex;
    ctx.fillRect(mx, my, matPxW, matPxH);
    if (!hasFrame && !ghostFrame) {
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 1;
      ctx.strokeRect(mx, my, matPxW, matPxH);
    }

    // Window opening geometry
    var wx = mx + calc.mm.left * scale;
    var wy = my + calc.mm.top * scale;
    var ww = calc.mm.winW * scale;
    var wh = calc.mm.winH * scale;

    if (!calc.windowInvalid && ww > 2 && wh > 2) {
      var px = mx + calc.mm.paperLeft * scale;
      var py = my + calc.mm.paperTop * scale;
      var pw = calc.mm.paperW * scale;
      var ph = calc.mm.paperH * scale;

      var bevelPx = state.ply === '8-ply'
        ? Math.max(5.5, Math.min(11, 2.8 * scale * 2.1))
        : Math.max(2.6, Math.min(5.5, 1.4 * scale * 1.9));
      bevelPx = Math.min(bevelPx, ww * 0.14, wh * 0.14);

      var bx = wx + bevelPx;
      var by = wy + bevelPx;
      var bw = Math.max(0, ww - bevelPx * 2);
      var bh = Math.max(0, wh - bevelPx * 2);

      // 45° bevel trapezoids
      ctx.fillStyle = mat.bevelDark;
      ctx.beginPath();
      ctx.moveTo(wx, wy); ctx.lineTo(wx + ww, wy);
      ctx.lineTo(bx + bw, by); ctx.lineTo(bx, by);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = mat.bevelDark;
      ctx.beginPath();
      ctx.moveTo(wx, wy); ctx.lineTo(bx, by);
      ctx.lineTo(bx, by + bh); ctx.lineTo(wx, wy + wh);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = mat.bevelLight;
      ctx.beginPath();
      ctx.moveTo(wx, wy + wh); ctx.lineTo(bx, by + bh);
      ctx.lineTo(bx + bw, by + bh); ctx.lineTo(wx + ww, wy + wh);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = mat.bevelLight;
      ctx.beginPath();
      ctx.moveTo(wx + ww, wy); ctx.lineTo(wx + ww, wy + wh);
      ctx.lineTo(bx + bw, by + bh); ctx.lineTo(bx + bw, by);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = mat.isDark ? 'rgba(0,0,0,0.35)' : 'rgba(0,0,0,0.16)';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(wx, wy, ww, wh);
      ctx.beginPath();
      ctx.moveTo(wx, wy); ctx.lineTo(bx, by);
      ctx.moveTo(wx + ww, wy); ctx.lineTo(bx + bw, by);
      ctx.moveTo(wx, wy + wh); ctx.lineTo(bx, by + bh);
      ctx.moveTo(wx + ww, wy + wh); ctx.lineTo(bx + bw, by + bh);
      ctx.stroke();

      // Clip & render paper base + photograph
      ctx.save();
      ctx.beginPath();
      ctx.rect(bx, by, bw, bh);
      ctx.clip();

      ctx.fillStyle = '#fbfaf6';
      ctx.fillRect(bx, by, bw, bh);

      if (state.mountStyle === 'reveal' && (calc.mm.paperLeft > calc.mm.left + 0.05 || calc.mm.paperRight > calc.mm.right + 0.05 || calc.mm.paperTop > calc.mm.top + 0.05 || calc.mm.paperBottom > calc.mm.bottom + 0.05)) {
        ctx.fillStyle = 'rgba(217, 70, 58, 0.28)';
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = '#fbfaf6';
        ctx.fillRect(px, py, pw, ph);
      }

      var ix = wx + calc.mm.imgOffsetX * scale;
      var iy = wy + calc.mm.imgOffsetY * scale;
      var iw = calc.mm.imageW * scale;
      var ih = calc.mm.imageH * scale;

      var photoSrc = uploadedImg || createSamplePrint(state.sampleId || 'alpine');
      drawImageFitted(ctx, photoSrc, ix, iy, iw, ih, uploadedImg ? state.photoFit : 'cover');

      if (state.mountStyle === 'reveal') {
        ctx.strokeStyle = 'rgba(0,0,0,0.08)';
        ctx.lineWidth = 0.7;
        ctx.strokeRect(ix, iy, iw, ih);

        var botRevealPx = (wy + wh) - (iy + ih);
        if (botRevealPx >= 10 && bw > 70) {
          ctx.fillStyle = 'rgba(70, 70, 68, 0.55)';
          var sigSize = Math.max(6.5, Math.min(10, botRevealPx * 0.44));
          ctx.font = 'italic ' + sigSize + 'px Georgia, serif';
          ctx.textBaseline = 'middle';
          var sigY = iy + ih + botRevealPx * 0.52;
          ctx.textAlign = 'left';
          ctx.fillText('1/10', Math.max(bx + 4, ix), sigY);
          ctx.textAlign = 'right';
          ctx.fillText('Signature', Math.min(bx + bw - 4, ix + iw), sigY);
        }
      }

      // Soft inner bevel shadow onto print
      var inSh = Math.max(2, bevelPx * 0.85);
      var tSh = ctx.createLinearGradient(0, by, 0, by + inSh);
      tSh.addColorStop(0, 'rgba(0,0,0,0.20)');
      tSh.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = tSh;
      ctx.fillRect(bx, by, bw, inSh);

      var lSh = ctx.createLinearGradient(bx, 0, bx + inSh, 0);
      lSh.addColorStop(0, 'rgba(0,0,0,0.14)');
      lSh.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = lSh;
      ctx.fillRect(bx, by, inSh, bh);

      ctx.restore();

      // Physical frame moulding rails overlapping the outer rabbet edge of the mat
      if (hasFrame) {
        ctx.save();
        // Cut out inner sight opening so moulding sits cleanly over [mx..sightX] rabbet band
        ctx.beginPath();
        ctx.rect(fx, fy, totalPxW, totalPxH);
        ctx.rect(sightX, sightY, sightW, sightH);
        ctx.fillStyle = frame.outer;
        ctx.fill('evenodd');

        var rim = Math.max(1.5, framePx * 0.22);
        ctx.beginPath();
        ctx.rect(fx + rim, fy + rim, totalPxW - rim * 2, totalPxH - rim * 2);
        ctx.rect(sightX, sightY, sightW, sightH);
        ctx.fillStyle = frame.mid;
        ctx.fill('evenodd');

        // Corner miter lines
        ctx.strokeStyle = 'rgba(0,0,0,0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(fx, fy); ctx.lineTo(sightX, sightY);
        ctx.moveTo(fx + totalPxW, fy); ctx.lineTo(sightX + sightW, sightY);
        ctx.moveTo(fx, fy + totalPxH); ctx.lineTo(sightX, sightY + sightH);
        ctx.moveTo(fx + totalPxW, fy + totalPxH); ctx.lineTo(sightX + sightW, sightY + sightH);
        ctx.stroke();

        // Inner sight edge lip
        ctx.strokeStyle = frame.inner;
        ctx.lineWidth = Math.max(1, framePx * 0.1);
        ctx.strokeRect(sightX, sightY, sightW, sightH);

        if (frame.id === 'white') {
          ctx.strokeStyle = 'rgba(0,0,0,0.22)';
          ctx.lineWidth = 1;
          ctx.strokeRect(fx + 0.5, fy + 0.5, totalPxW - 1, totalPxH - 1);
        }

        // Subtle inner shadow cast by frame lip onto visible mat
        var lipShadow = Math.max(3, Math.min(8, framePx * 0.26));
        var sgTop = ctx.createLinearGradient(0, sightY, 0, sightY + lipShadow);
        sgTop.addColorStop(0, 'rgba(0,0,0,0.18)');
        sgTop.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = sgTop;
        ctx.fillRect(sightX, sightY, sightW, lipShadow);

        var sgLeft = ctx.createLinearGradient(sightX, 0, sightX + lipShadow, 0);
        sgLeft.addColorStop(0, 'rgba(0,0,0,0.12)');
        sgLeft.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = sgLeft;
        ctx.fillRect(sightX, sightY, lipShadow, sightH);
        ctx.restore();
      } else if (ghostFrame) {
        // Frameless mode + Rabbet toggle: show ghosted translucent frame moulding overlapping the outer rabbet
        ctx.save();
        ctx.beginPath();
        ctx.rect(fx, fy, totalPxW, totalPxH);
        ctx.rect(sightX, sightY, sightW, sightH);
        ctx.fillStyle = 'rgba(36, 38, 42, 0.22)';
        ctx.fill('evenodd');
        ctx.strokeStyle = 'rgba(36, 38, 42, 0.5)';
        ctx.lineWidth = 1;
        ctx.strokeRect(fx, fy, totalPxW, totalPxH);
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(sightX, sightY, sightW, sightH);
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Overlay: Frame Rabbet X-Ray (shows exact hidden outer mat edge tucked behind the frame moulding!)
      if (state.showRabbet && rPx > 0) {
        var rabLineColor = (hasFrame && frame.id !== 'white') ? 'rgba(244, 192, 82, 0.92)' : 'rgba(180, 112, 16, 0.9)';
        ctx.save();
        // Translucent amber highlight over the overlapped rabbet channel [mx..sightX]
        ctx.beginPath();
        ctx.rect(mx, my, matPxW, matPxH);
        ctx.rect(sightX, sightY, sightW, sightH);
        ctx.fillStyle = 'rgba(244, 186, 66, 0.16)';
        ctx.fill('evenodd');

        // Dashed x-ray outline marking the hidden mat edge tucked behind the frame lip
        ctx.strokeStyle = rabLineColor;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(mx, my, matPxW, matPxH);
        ctx.setLineDash([]);

        if (!compact && matPxW > 130) {
          var rabLabel = 'RABBET ' + formatShort(rabbetMm, state);
          ctx.font = '600 8.5px Raleway, sans-serif';
          ctx.fillStyle = (hasFrame && frame.id !== 'white') ? 'rgba(248, 208, 112, 0.96)' : 'rgba(148, 92, 8, 0.92)';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillText(rabLabel, mx + 3, fy + 3);
        }
        ctx.restore();
      }

      // Overlay: Paper X-Ray (drawn over frame rails so off-center paper collisions are unmistakable)
      if (state.showPaperXray) {
        var xrayBad = calc.paperOverflowsOuter || calc.paperInRabbet || calc.status === 'error';
        var xrayColor = xrayBad ? '#c2362a' : '#295fbd';
        ctx.save();
        ctx.fillStyle = xrayBad ? 'rgba(194, 54, 42, 0.08)' : 'rgba(41, 95, 189, 0.07)';
        ctx.fillRect(px, py, pw, ph);
        ctx.strokeStyle = xrayColor;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(px, py, pw, ph);
        ctx.setLineDash([]);

        if (pw > 60) {
          ctx.fillStyle = xrayColor;
          var h1x = px + pw * 0.22;
          var h2x = px + pw * 0.78;
          ctx.fillRect(h1x - 8, py - 5, 16, 4);
          ctx.fillRect(h1x - 3, py - 2, 6, 8);
          ctx.fillRect(h2x - 8, py - 5, 16, 4);
          ctx.fillRect(h2x - 3, py - 2, 6, 8);
        }

        if (!compact && pw > 100) {
          drawPill(ctx, 'PAPER ' + formatShort(calc.mm.paperW, state) + ' × ' + formatShort(calc.mm.paperH, state), px + pw / 2, py + 12, {
            bg: 'rgba(255,255,255,0.92)',
            border: xrayColor,
            color: xrayColor,
            font: '600 9px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
            height: 14
          });
        }
        ctx.restore();
      }

      // Overlay: Clean Non-Overlapping Dimensions
      if (state.showDimensions) {
        var dimColor = mat.isDark ? '#78a5ec' : '#295fbd';
        var innerDimColor = mat.isDark ? '#e6f0ff' : '#1f4f9e';
        var dimFont = compact
          ? '600 9.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
          : '600 10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        var pillH = compact ? 15 : 17;

        // Single clean OUTER W × H pill above the frame — avoids competing side outer-H pill!
        drawDimLine(ctx, mx, fy - 18, mx + matPxW, fy - 18,
          'OUTER ' + formatShort(calc.mm.outerW, state) + ' × ' + formatShort(calc.mm.outerH, state), {
            color: '#444444', pillBorder: '#b5b5b0', pillColor: '#222222', font: dimFont
          });

        var topStr = formatShort(calc.mm.top, state);
        var botStr = formatShort(calc.mm.bottom, state);
        var leftStr = formatShort(calc.mm.left, state);
        var rightStr = formatShort(calc.mm.right, state);

        // Top & Bottom arrows (centered vertically inside top/bottom borders)
        if (wy - my > 10) {
          drawDimLine(ctx, wx + ww / 2, my, wx + ww / 2, wy, topStr, {
            color: innerDimColor, pillBorder: dimColor, pillColor: '#1f4f9e', font: dimFont
          });
        }
        if ((my + matPxH) - (wy + wh) > 10) {
          drawDimLine(ctx, wx + ww / 2, wy + wh, wx + ww / 2, my + matPxH, botStr, {
            color: innerDimColor, pillBorder: dimColor, pillColor: '#1f4f9e', font: dimFont
          });
        }

        // Left & Right borders: ALWAYS place pill cleanly outside frame if border is narrower than pill!
        ctx.save();
        ctx.font = dimFont;
        var lPillW = ctx.measureText(leftStr).width + 12;
        var rPillW = ctx.measureText(rightStr).width + 12;
        ctx.restore();

        var midY = wy + wh / 2;
        var leftBorderPx = wx - mx;
        var rightBorderPx = (mx + matPxW) - (wx + ww);

        if (leftBorderPx >= lPillW + 10) {
          drawDimLine(ctx, mx, midY, wx, midY, leftStr, {
            color: innerDimColor, pillBorder: dimColor, pillColor: '#1f4f9e', font: dimFont
          });
        } else {
          drawDimLine(ctx, mx, midY, wx, midY, '', { color: innerDimColor, noArrows: leftBorderPx < 10 });
          var lxOut = Math.max(lPillW / 2 + 6, fx - 10 - lPillW / 2);
          ctx.save();
          ctx.strokeStyle = 'rgba(41,95,189,0.55)';
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 2]);
          ctx.beginPath();
          ctx.moveTo(mx, midY); ctx.lineTo(lxOut + lPillW / 2, midY);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
          drawPill(ctx, leftStr, lxOut, midY, {
            border: dimColor, color: '#1f4f9e', font: dimFont, height: pillH
          });
        }

        if (rightBorderPx >= rPillW + 10) {
          drawDimLine(ctx, wx + ww, midY, mx + matPxW, midY, rightStr, {
            color: innerDimColor, pillBorder: dimColor, pillColor: '#1f4f9e', font: dimFont
          });
        } else {
          drawDimLine(ctx, wx + ww, midY, mx + matPxW, midY, '', { color: innerDimColor, noArrows: rightBorderPx < 10 });
          var rxOut = Math.min(W - rPillW / 2 - 6, fx + totalPxW + 10 + rPillW / 2);
          ctx.save();
          ctx.strokeStyle = 'rgba(41,95,189,0.55)';
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 2]);
          ctx.beginPath();
          ctx.moveTo(mx + matPxW, midY); ctx.lineTo(rxOut - rPillW / 2, midY);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
          drawPill(ctx, rightStr, rxOut, midY, {
            border: dimColor, color: '#1f4f9e', font: dimFont, height: pillH
          });
        }
      }
    } else {
      ctx.fillStyle = 'rgba(194, 54, 42, 0.14)';
      ctx.fillRect(mx + 12, my + 12, matPxW - 24, matPxH - 24);
      ctx.fillStyle = '#9a2424';
      ctx.font = '600 13px Raleway, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Window exceeds mat bounds — adjust image or frame size', mx + matPxW / 2, my + matPxH / 2);
    }

    // Optional real-world scale reference object (bottom-aligned to frame)
    if (ref && refPxW >= 4 && refPxH >= 4) {
      var refX = fx + totalPxW + refGapPx;
      var refY = fy + totalPxH - refPxH;
      drawScaleRefObject(ctx, ref, refX, refY, scale, compact);
    }

    return {
      scalePxPerMm: scale,
      scalePct: Math.round((scale / pxPerMm) * 100),
      actualMode: actualMode
    };
  }

  /* -----------------------------------------------------------------------
   * 2. Mirrored Back-of-Mat Cutting Blueprint (Face Down)
   *    Zero-overlap layout:
   *      - Single combined BLANK W × H header above board
   *      - LEFT / RIGHT stop-bar callout pills ALWAYS placed cleanly in left/right gutters
   *      - TOP / BOTTOM pills centered on their arrows; edge orientation tags placed cleanly outside
   * ----------------------------------------------------------------------- */
  function renderBack(canvas, state, calc, renderOpts) {
    var ro = renderOpts || {};
    var monitorPpi = Math.max(40, Math.min(300, Number(ro.monitorPpi || state.monitorPpi || 96)));
    var pxPerMm = monitorPpi / M.MM_PER_IN;
    var actualMode = ro.scaleMode === 'actual';

    var mat = getMatColor(state.matColor);
    var outerW = calc.mm.outerW;
    var outerH = calc.mm.outerH;

    var parent = canvas.parentElement;
    var approxW = (parent && parent.clientWidth) || 720;
    var compact = !actualMode && approxW < 480;

    var sideGutter = compact ? 82 : 126;
    var topGutter = compact ? 52 : 66;
    var botGutter = compact ? 32 : 42;

    var desiredW = actualMode ? (outerW * pxPerMm + sideGutter * 2) : 0;
    var desiredH = actualMode ? (outerH * pxPerMm + topGutter + botGutter) : 0;

    var setup = setupCanvasWithScale(canvas, { actualMode: actualMode, desiredW: desiredW, desiredH: desiredH });
    var ctx = setup.ctx;
    var W = setup.w;
    var H = setup.h;

    // Drafting mat background with faint grid
    ctx.fillStyle = '#f4f4f1';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(0,0,0,0.038)';
    ctx.lineWidth = 1;
    for (var gx = 0; gx < W; gx += 24) {
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
    }
    for (var gy = 0; gy < H; gy += 24) {
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
    }

    var availW = Math.max(80, W - sideGutter * 2);
    var availH = Math.max(70, H - topGutter - botGutter);
    var scale = actualMode ? pxPerMm : Math.min(availW / outerW, availH / outerH);

    var matPxW = outerW * scale;
    var matPxH = outerH * scale;
    var mx = (W - matPxW) / 2;
    var my = topGutter + Math.max(0, (H - topGutter - botGutter - matPxH) / 2);

    var dimFont = compact
      ? '600 9.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
      : '600 10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    var pillH = compact ? 15 : 17;

    // Orientation banner above board
    drawPill(ctx, compact ? 'FACE DOWN · L/R MIRRORED' : 'FACE DOWN · BACK OF BOARD (LEFT / RIGHT MIRRORED)',
      W / 2, Math.max(14, my - (compact ? 38 : 46)), {
        bg: '#222222', border: 'none', color: '#ffffff',
        font: (compact ? '600 8.5px' : '600 10px') + ' Raleway, sans-serif',
        height: compact ? 16 : 20, padX: compact ? 7 : 10
      });

    // Combined BLANK W × H line above board (no right-side outer-H pill to collide with R!)
    drawDimLine(ctx, mx, my - (compact ? 14 : 18), mx + matPxW, my - (compact ? 14 : 18),
      'BLANK ' + formatShort(outerW, state) + ' × ' + formatShort(outerH, state), {
        color: '#222222', pillBorder: '#888884', pillColor: '#111111', font: dimFont
      });

    // Mat blank drop shadow & fill
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.12)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = mat.backHex;
    ctx.fillRect(mx, my, matPxW, matPxH);
    ctx.restore();

    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(mx, my, matPxW, matPxH);

    // Subtle cutter guide rail indicator along left edge
    ctx.save();
    ctx.strokeStyle = 'rgba(41, 95, 189, 0.32)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(mx + 5, my - 4);
    ctx.lineTo(mx + 5, my + matPxH + 4);
    ctx.stroke();
    ctx.restore();

    var wx = mx + calc.mm.backLeft * scale;
    var wy = my + calc.mm.backTop * scale;
    var ww = calc.mm.winW * scale;
    var wh = calc.mm.winH * scale;

    if (!calc.windowInvalid && ww > 2 && wh > 2) {
      // Extended light graphite pencil layout lines
      ctx.save();
      ctx.strokeStyle = 'rgba(90, 90, 86, 0.45)';
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(mx, wy); ctx.lineTo(mx + matPxW, wy);
      ctx.moveTo(mx, wy + wh); ctx.lineTo(mx + matPxW, wy + wh);
      ctx.moveTo(wx, my); ctx.lineTo(wx, my + matPxH);
      ctx.moveTo(wx + ww, my); ctx.lineTo(wx + ww, my + matPxH);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Waste cutout fill + bold orange-red cut line
      ctx.fillStyle = 'rgba(194, 65, 12, 0.055)';
      ctx.fillRect(wx, wy, ww, wh);
      ctx.strokeStyle = '#c2410c';
      ctx.lineWidth = 1.9;
      ctx.strokeRect(wx, wy, ww, wh);

      // 4 corner plunge targets (⊕)
      var corners = [[wx, wy], [wx + ww, wy], [wx, wy + wh], [wx + ww, wy + wh]];
      corners.forEach(function (pt) {
        ctx.save();
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#c2410c';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(pt[0], pt[1], compact ? 3.8 : 4.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(pt[0] - (compact ? 6 : 7.5), pt[1]); ctx.lineTo(pt[0] + (compact ? 6 : 7.5), pt[1]);
        ctx.moveTo(pt[0], pt[1] - (compact ? 6 : 7.5)); ctx.lineTo(pt[0], pt[1] + (compact ? 6 : 7.5));
        ctx.stroke();
        ctx.restore();
      });

      // Center window info (completely unobstructed because L/R pills sit in outer gutters!)
      var cx = wx + ww / 2;
      var cy = wy + wh / 2;
      if (ww > 72 && wh > 36) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (!compact && wh > 62) {
          ctx.fillStyle = '#9a3412';
          ctx.font = '600 9.5px Raleway, sans-serif';
          ctx.fillText('CUTOUT WINDOW', cx, cy - 13);
        }
        ctx.font = (compact ? '600 9.5px' : '700 11.5px') + ' ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        ctx.fillStyle = '#222222';
        ctx.fillText(formatShort(calc.mm.winW, state) + ' × ' + formatShort(calc.mm.winH, state), cx, compact ? cy : cy + 2);
        if (!compact && wh > 68) {
          ctx.font = '400 9.5px Raleway, sans-serif';
          ctx.fillStyle = '#666666';
          ctx.fillText('Plunge blade at ⊕ corners', cx, cy + 18);
        }
      }

      // TOP & BOTTOM arrows (centered on their border bands)
      var topLabel = 'TOP ' + formatShort(calc.mm.backTop, state);
      var botLabel = (calc.mm.backBottom > calc.mm.backTop + 0.5 ? 'BOT (WT) ' : 'BOT ') + formatShort(calc.mm.backBottom, state);
      if (wy - my > 8) {
        drawDimLine(ctx, cx, my, cx, wy, topLabel, { color: '#295fbd', font: dimFont });
      }
      if ((my + matPxH) - (wy + wh) > 8) {
        drawDimLine(ctx, cx, wy + wh, cx, my + matPxH, botLabel, { color: '#295fbd', font: dimFont });
      }

      // LEFT & RIGHT arrows + pills anchored in outer gutters (zero overlap guarantee!)
      drawDimLine(ctx, mx, cy, wx, cy, '', { color: '#295fbd', noArrows: (wx - mx) < 10 });
      drawDimLine(ctx, wx + ww, cy, mx + matPxW, cy, '', { color: '#295fbd', noArrows: ((mx + matPxW) - (wx + ww)) < 10 });

      var lPrefix = calc.sidesDiffer ? (compact ? 'L(FR): ' : 'L (Front R): ') : 'LEFT: ';
      var rPrefix = calc.sidesDiffer ? (compact ? 'R(FL): ' : 'R (Front L): ') : 'RIGHT: ';
      var lText = lPrefix + formatShort(calc.mm.backLeft, state);
      var rText = rPrefix + formatShort(calc.mm.backRight, state);

      ctx.save();
      ctx.font = dimFont;
      var lBoxW = ctx.measureText(lText).width + 12;
      var rBoxW = ctx.measureText(rText).width + 12;
      ctx.restore();

      var lBoxCx = Math.max(lBoxW / 2 + 6, mx - 12 - lBoxW / 2);
      var rBoxCx = Math.min(W - rBoxW / 2 - 6, mx + matPxW + 12 + rBoxW / 2);

      // Dashed leader lines connecting edge-to-window arrows to gutter pills
      ctx.save();
      ctx.strokeStyle = 'rgba(41, 95, 189, 0.55)';
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.moveTo(mx, cy); ctx.lineTo(lBoxCx + lBoxW / 2, cy);
      ctx.moveTo(mx + matPxW, cy); ctx.lineTo(rBoxCx - rBoxW / 2, cy);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      drawPill(ctx, lText, lBoxCx, cy, { border: '#295fbd', color: '#1c3f7a', font: dimFont, height: pillH });
      drawPill(ctx, rText, rBoxCx, cy, { border: '#295fbd', color: '#1c3f7a', font: dimFont, height: pillH });

      // Edge orientation label tucked safely BELOW the board (never colliding with TOP/BOT pills!)
      ctx.fillStyle = '#555555';
      ctx.font = (compact ? '600 8.5px' : '600 9.5px') + ' Raleway, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText('▲ TOP EDGE ABOVE  ·  ▼ WEIGHTED BOTTOM EDGE BELOW', W / 2, my + matPxH + (compact ? 6 : 8));
    }

    if (!compact) {
      ctx.fillStyle = '#555555';
      ctx.font = '400 10px Raleway, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText('Set mat cutter stop-bar to blue edge-to-line distances · Bevel blade faces outward from center waste', W / 2, H - 7);
    }

    return {
      scalePxPerMm: scale,
      scalePct: Math.round((scale / pxPerMm) * 100),
      actualMode: actualMode
    };
  }

  /* -----------------------------------------------------------------------
   * 3. Vector SVG Generator for Printable Cut Sheet (Ink-Friendly B&W)
   *    Wide viewBox (760×400) + combined BLANK W × H header so LEFT / RIGHT
   *    boxed labels never clip in portrait, square, OR landscape orientations!
   * ----------------------------------------------------------------------- */
  function escapeXml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function buildCutSheetSVG(state, calc) {
    var VW = 760;
    var VH = 400;
    var padX = 166;
    var padTop = 62;
    var padBot = 46;

    var outerW = calc.mm.outerW;
    var outerH = calc.mm.outerH;
    var scale = Math.min((VW - padX * 2) / outerW, (VH - padTop - padBot) / outerH);

    var mw = outerW * scale;
    var mh = outerH * scale;
    var mx = (VW - mw) / 2;
    var my = padTop + (VH - padTop - padBot - mh) / 2;

    var wx = mx + calc.mm.backLeft * scale;
    var wy = my + calc.mm.backTop * scale;
    var ww = Math.max(0, calc.mm.winW * scale);
    var wh = Math.max(0, calc.mm.winH * scale);

    var topTxt = 'TOP: ' + formatShort(calc.mm.backTop, state);
    var botTxt = 'BOTTOM: ' + formatShort(calc.mm.backBottom, state);
    var leftTxt = (calc.sidesDiffer ? 'LEFT (Front R): ' : 'LEFT: ') + formatShort(calc.mm.backLeft, state);
    var rightTxt = (calc.sidesDiffer ? 'RIGHT (Front L): ' : 'RIGHT: ') + formatShort(calc.mm.backRight, state);
    var winTxt = formatShort(calc.mm.winW, state) + ' × ' + formatShort(calc.mm.winH, state);
    var blankTxt = 'OUTER BLANK: ' + formatShort(outerW, state) + ' × ' + formatShort(outerH, state);

    var svg = [];
    svg.push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + VW + ' ' + VH + '" class="md-sheet-svg" role="img" aria-label="Face-down back-of-mat cutting blueprint">');
    svg.push('<defs>');
    svg.push('<marker id="mdArr" viewBox="0 0 8 8" refX="4" refY="4" markerWidth="5" markerHeight="5" orient="auto-start-reverse">');
    svg.push('<path d="M0,1 L8,4 L0,7 z" fill="#111111"/>');
    svg.push('</marker>');
    svg.push('</defs>');

    // Title band
    svg.push('<text x="' + (VW / 2) + '" y="20" text-anchor="middle" font-family="Raleway, Helvetica, Arial, sans-serif" font-size="11" font-weight="600" letter-spacing="1" fill="#111111">FACE DOWN — BACK OF BOARD (LEFT / RIGHT MIRRORED)</text>');

    // Combined outer blank W × H dimension line (no colliding right-side H arrow!)
    var blankBoxW = Math.max(150, blankTxt.length * 6.8 + 18);
    svg.push('<line x1="' + mx + '" y1="' + (my - 18) + '" x2="' + (mx + mw) + '" y2="' + (my - 18) + '" stroke="#111" stroke-width="1" marker-start="url(#mdArr)" marker-end="url(#mdArr)"/>');
    svg.push('<rect x="' + (mx + mw / 2 - blankBoxW / 2) + '" y="' + (my - 27) + '" width="' + blankBoxW + '" height="17" fill="#fff"/>');
    svg.push('<text x="' + (mx + mw / 2) + '" y="' + (my - 15) + '" text-anchor="middle" font-family="ui-monospace, Menlo, Consolas, monospace" font-size="10.5" font-weight="700" fill="#111">' + escapeXml(blankTxt) + '</text>');

    // Outer mat rectangle
    svg.push('<rect x="' + mx + '" y="' + my + '" width="' + mw + '" height="' + mh + '" fill="#fafafa" stroke="#111111" stroke-width="1.8"/>');

    if (!calc.windowInvalid && ww > 2 && wh > 2) {
      // Extended pencil lines
      svg.push('<g stroke="#666666" stroke-width="0.9" stroke-dasharray="4 3">');
      svg.push('<line x1="' + mx + '" y1="' + wy + '" x2="' + (mx + mw) + '" y2="' + wy + '"/>');
      svg.push('<line x1="' + mx + '" y1="' + (wy + wh) + '" x2="' + (mx + mw) + '" y2="' + (wy + wh) + '"/>');
      svg.push('<line x1="' + wx + '" y1="' + my + '" x2="' + wx + '" y2="' + (my + mh) + '"/>');
      svg.push('<line x1="' + (wx + ww) + '" y1="' + my + '" x2="' + (wx + ww) + '" y2="' + (my + mh) + '"/>');
      svg.push('</g>');

      // Cutout window
      svg.push('<rect x="' + wx + '" y="' + wy + '" width="' + ww + '" height="' + wh + '" fill="#ffffff" stroke="#111111" stroke-width="1.8"/>');

      // Corner plunge target circles
      var corners = [[wx, wy], [wx + ww, wy], [wx, wy + wh], [wx + ww, wy + wh]];
      corners.forEach(function (pt) {
        svg.push('<circle cx="' + pt[0] + '" cy="' + pt[1] + '" r="4.5" fill="#fff" stroke="#111" stroke-width="1.2"/>');
        svg.push('<line x1="' + (pt[0] - 8) + '" y1="' + pt[1] + '" x2="' + (pt[0] + 8) + '" y2="' + pt[1] + '" stroke="#111" stroke-width="0.9"/>');
        svg.push('<line x1="' + pt[0] + '" y1="' + (pt[1] - 8) + '" x2="' + pt[0] + '" y2="' + (pt[1] + 8) + '" stroke="#111" stroke-width="0.9"/>');
      });

      var cx = wx + ww / 2;
      var cy = wy + wh / 2;

      // TOP arrow + label
      svg.push('<line x1="' + cx + '" y1="' + my + '" x2="' + cx + '" y2="' + wy + '" stroke="#111" stroke-width="1" marker-start="url(#mdArr)" marker-end="url(#mdArr)"/>');
      var tBoxW = Math.max(82, topTxt.length * 6.5 + 14);
      svg.push('<rect x="' + (cx - tBoxW / 2) + '" y="' + ((my + wy) / 2 - 9) + '" width="' + tBoxW + '" height="18" fill="#fff" stroke="#111" stroke-width="0.9"/>');
      svg.push('<text x="' + cx + '" y="' + ((my + wy) / 2 + 3.5) + '" text-anchor="middle" font-family="ui-monospace, Menlo, Consolas, monospace" font-size="10" font-weight="600" fill="#111">' + escapeXml(topTxt) + '</text>');

      // BOTTOM arrow + label
      svg.push('<line x1="' + cx + '" y1="' + (wy + wh) + '" x2="' + cx + '" y2="' + (my + mh) + '" stroke="#111" stroke-width="1" marker-start="url(#mdArr)" marker-end="url(#mdArr)"/>');
      var bBoxW = Math.max(94, botTxt.length * 6.5 + 14);
      svg.push('<rect x="' + (cx - bBoxW / 2) + '" y="' + ((wy + wh + my + mh) / 2 - 9) + '" width="' + bBoxW + '" height="18" fill="#fff" stroke="#111" stroke-width="0.9"/>');
      svg.push('<text x="' + cx + '" y="' + ((wy + wh + my + mh) / 2 + 3.5) + '" text-anchor="middle" font-family="ui-monospace, Menlo, Consolas, monospace" font-size="10" font-weight="600" fill="#111">' + escapeXml(botTxt) + '</text>');

      // LEFT & RIGHT arrows + boxed labels in clean guaranteed gutters
      svg.push('<line x1="' + mx + '" y1="' + cy + '" x2="' + wx + '" y2="' + cy + '" stroke="#111" stroke-width="1" marker-start="url(#mdArr)" marker-end="url(#mdArr)"/>');
      var lBoxW = Math.min(padX - 18, Math.max(82, leftTxt.length * 6.4 + 14));
      var lBoxX = Math.max(6, mx - lBoxW - 10);
      svg.push('<line x1="' + (lBoxX + lBoxW) + '" y1="' + cy + '" x2="' + mx + '" y2="' + cy + '" stroke="#444" stroke-width="0.8" stroke-dasharray="2 2"/>');
      svg.push('<rect x="' + lBoxX + '" y="' + (cy - 10) + '" width="' + lBoxW + '" height="20" fill="#fff" stroke="#111" stroke-width="0.9"/>');
      svg.push('<text x="' + (lBoxX + lBoxW / 2) + '" y="' + (cy + 3.5) + '" text-anchor="middle" font-family="ui-monospace, Menlo, Consolas, monospace" font-size="9.8" font-weight="700" fill="#111">' + escapeXml(leftTxt) + '</text>');

      svg.push('<line x1="' + (wx + ww) + '" y1="' + cy + '" x2="' + (mx + mw) + '" y2="' + cy + '" stroke="#111" stroke-width="1" marker-start="url(#mdArr)" marker-end="url(#mdArr)"/>');
      var rBoxW = Math.min(padX - 18, Math.max(82, rightTxt.length * 6.4 + 14));
      var rBoxX = Math.min(VW - rBoxW - 6, mx + mw + 10);
      svg.push('<line x1="' + (mx + mw) + '" y1="' + cy + '" x2="' + rBoxX + '" y2="' + cy + '" stroke="#444" stroke-width="0.8" stroke-dasharray="2 2"/>');
      svg.push('<rect x="' + rBoxX + '" y="' + (cy - 10) + '" width="' + rBoxW + '" height="20" fill="#fff" stroke="#111" stroke-width="0.9"/>');
      svg.push('<text x="' + (rBoxX + rBoxW / 2) + '" y="' + (cy + 3.5) + '" text-anchor="middle" font-family="ui-monospace, Menlo, Consolas, monospace" font-size="9.8" font-weight="700" fill="#111">' + escapeXml(rightTxt) + '</text>');

      // Window center text
      svg.push('<text x="' + cx + '" y="' + (cy - 10) + '" text-anchor="middle" font-family="Raleway, Helvetica, Arial, sans-serif" font-size="9.5" font-weight="600" letter-spacing="0.8" fill="#444">CUTOUT WINDOW</text>');
      svg.push('<text x="' + cx + '" y="' + (cy + 8) + '" text-anchor="middle" font-family="ui-monospace, Menlo, Consolas, monospace" font-size="13" font-weight="700" fill="#111">' + escapeXml(winTxt) + '</text>');
      svg.push('<text x="' + cx + '" y="' + (cy + 24) + '" text-anchor="middle" font-family="Raleway, Helvetica, Arial, sans-serif" font-size="8.5" fill="#555">Plunge &amp; stop blade at corner marks</text>');
    }

    svg.push('<text x="' + (VW / 2) + '" y="' + (my + mh + 20) + '" text-anchor="middle" font-family="Raleway, Helvetica, Arial, sans-serif" font-size="9" font-weight="600" fill="#333">▲ TOP EDGE ABOVE  ·  ▼ WEIGHTED BOTTOM EDGE BELOW</text>');
    svg.push('<text x="' + (VW / 2) + '" y="' + (VH - 10) + '" text-anchor="middle" font-family="Raleway, Helvetica, Arial, sans-serif" font-size="9" fill="#555">Cut bevel on penciled back side only — blade angled outward from center waste</text>');
    svg.push('</svg>');

    return svg.join('');
  }

  root.MatDesignerRenderer = {
    renderFront: renderFront,
    renderBack: renderBack,
    buildCutSheetSVG: buildCutSheetSVG
  };
})(window);
