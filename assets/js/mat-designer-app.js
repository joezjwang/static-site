/* Mat Board Designer — Interactive Controller & localStorage Persistence */
(function () {
  'use strict';

  var appEl = document.getElementById('mat-designer-app');
  if (!appEl || !window.MatDesignerMath || !window.MatDesignerRenderer) return;

  var M = window.MatDesignerMath;
  var R = window.MatDesignerRenderer;
  var STORAGE_KEY = 'zjwang_mat_designer_v1';

  var state = loadState();
  var uploadedImg = null;
  var uploadedObjectUrl = null;
  var lastCalc = null;
  var saveTimer = null;
  var rafId = null;

  function $(id) { return document.getElementById(id); }

  function sanitizeNumber(v, fallback, min) {
    var n = Number(v);
    if (!isFinite(n)) return fallback;
    if (min != null && n < min) return min;
    return n;
  }

  function loadState() {
    var def = M.createDefaultState();
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return def;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return def;

      def.title = typeof parsed.title === 'string' ? parsed.title.slice(0, 80) : def.title;
      def.unit = parsed.unit === 'mm' ? 'mm' : 'in';
      def.snap = typeof parsed.snap === 'boolean' ? parsed.snap : def.snap;
      def.viewMode = parsed.viewMode === 'back' ? 'back' : 'front';
      def.sampleId = (parsed.sampleId === 'architecture' || parsed.sampleId === 'minimal') ? parsed.sampleId : 'alpine';
      def.photoFit = parsed.photoFit === 'contain' ? 'contain' : 'cover';

      def.paperW = sanitizeNumber(parsed.paperW, def.paperW, 20);
      def.paperH = sanitizeNumber(parsed.paperH, def.paperH, 20);
      def.imageW = sanitizeNumber(parsed.imageW, def.imageW, 10);
      def.imageH = sanitizeNumber(parsed.imageH, def.imageH, 10);
      def.imgPosMode = parsed.imgPosMode === 'custom' ? 'custom' : 'centered';
      def.imgPaperTop = sanitizeNumber(parsed.imgPaperTop, def.imgPaperTop, 0);
      def.imgPaperLeft = sanitizeNumber(parsed.imgPaperLeft, def.imgPaperLeft, 0);
      def.frameW = sanitizeNumber(parsed.frameW, def.frameW, 40);
      def.frameH = sanitizeNumber(parsed.frameH, def.frameH, 40);

      def.paperPreset = typeof parsed.paperPreset === 'string' ? parsed.paperPreset : M.matchPresetId(M.PAPER_PRESETS, def.paperW, def.paperH);
      def.framePreset = typeof parsed.framePreset === 'string' ? parsed.framePreset : M.matchPresetId(M.FRAME_PRESETS, def.frameW, def.frameH);

      def.mountStyle = parsed.mountStyle === 'reveal' ? 'reveal' : 'overlap';
      def.overlap = sanitizeNumber(parsed.overlap, def.overlap, 0);
      def.revealSide = sanitizeNumber(parsed.revealSide, def.revealSide, 0);
      def.revealTop = sanitizeNumber(parsed.revealTop, def.revealTop, 0);
      def.revealBottom = sanitizeNumber(parsed.revealBottom, def.revealBottom, 0);

      def.balanceMode = (parsed.balanceMode === 'centered' || parsed.balanceMode === 'custom') ? parsed.balanceMode : 'optical';
      def.bottomWeight = sanitizeNumber(parsed.bottomWeight, def.bottomWeight, 0);
      def.customTop = sanitizeNumber(parsed.customTop, def.customTop, 0);
      def.customLeft = sanitizeNumber(parsed.customLeft, def.customLeft, 0);

      def.rabbet = sanitizeNumber(parsed.rabbet, def.rabbet, 0);
      def.ply = parsed.ply === '8-ply' ? '8-ply' : '4-ply';
      def.matColor = M.getPresetById(M.MAT_COLORS, parsed.matColor) ? parsed.matColor : def.matColor;
      def.frameStyle = M.getPresetById(M.FRAME_STYLES, parsed.frameStyle) ? parsed.frameStyle : def.frameStyle;

      def.showDimensions = typeof parsed.showDimensions === 'boolean' ? parsed.showDimensions : def.showDimensions;
      def.showRabbet = typeof parsed.showRabbet === 'boolean' ? parsed.showRabbet : def.showRabbet;
      def.showPaperXray = typeof parsed.showPaperXray === 'boolean' ? parsed.showPaperXray : def.showPaperXray;

      def.scaleMode = parsed.scaleMode === 'actual' ? 'actual' : 'fit';
      def.monitorPpi = M.clamp(sanitizeNumber(parsed.monitorPpi, def.monitorPpi, 60), 60, 200);
      def.monitorCalibrated = typeof parsed.monitorCalibrated === 'boolean' ? parsed.monitorCalibrated : false;
      def.scaleRef = M.getPresetById(M.SCALE_REFS, parsed.scaleRef) ? parsed.scaleRef : 'none';
      return def;
    } catch (e) {
      return def;
    }
  }

  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (e) {
        // Ignore storage quota errors
      }
    }, 180);
  }

  function unitFactor() {
    return state.unit === 'mm' ? 1 : M.MM_PER_IN;
  }

  function inputStep() {
    return state.unit === 'mm' ? '1' : '0.0625';
  }

  function toInputStr(mm) {
    var val = mm / unitFactor();
    if (state.unit === 'mm') {
      return String(M.roundTo(val, state.snap ? 1 : 1));
    }
    return String(M.roundTo(val, 4));
  }

  function parseInputMm(el, minValMm) {
    var raw = parseFloat(el.value);
    if (!isFinite(raw)) return null;
    var mm = raw * unitFactor();
    if (minValMm != null && mm < minValMm) mm = minValMm;
    return mm;
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* -----------------------------------------------------------------------
   * Build Dynamic Selects, Chips, Scenario Presets & Swatches
   * ----------------------------------------------------------------------- */
  function populatePresetSelect(selectEl, presets, groups) {
    var html = [];
    groups.forEach(function (g) {
      html.push('<optgroup label="' + escapeHtml(g.label) + '">');
      presets.forEach(function (p) {
        if (p.region === g.region) {
          html.push('<option value="' + p.id + '">' + escapeHtml(p.label) + '</option>');
        }
      });
      html.push('</optgroup>');
    });
    html.push('<option value="custom">Custom Dimensions</option>');
    selectEl.innerHTML = html.join('');
  }

  function buildOverlapChips() {
    var row = $('md-overlap-chips');
    var chips = state.unit === 'mm'
      ? [{ label: '3 mm', mm: 3 }, { label: '4 mm', mm: 4 }, { label: '6 mm', mm: 6 }]
      : [{ label: '1/8"', mm: 0.125 * M.MM_PER_IN }, { label: '3/16"', mm: 0.1875 * M.MM_PER_IN }, { label: '1/4"', mm: 0.25 * M.MM_PER_IN }];
    row.innerHTML = chips.map(function (c) {
      return '<button type="button" class="md-chip" data-overlap-mm="' + c.mm + '">' + escapeHtml(c.label) + '</button>';
    }).join('');
  }

  function buildSwatches() {
    var matRow = $('md-mat-swatches');
    matRow.innerHTML = M.MAT_COLORS.map(function (c) {
      return '<button type="button" class="md-swatch" data-mat-color="' + c.id + '" title="' + escapeHtml(c.label) + '" aria-label="' + escapeHtml(c.label) + '" style="background-color:' + c.hex + ';"></button>';
    }).join('');
    matRow.addEventListener('click', function (e) {
      var b = e.target.closest('[data-mat-color]');
      if (!b) return;
      state.matColor = b.getAttribute('data-mat-color');
      syncSwatches();
      scheduleRender();
      scheduleSave();
    });

    var frameRow = $('md-frame-swatches');
    frameRow.innerHTML = M.FRAME_STYLES.map(function (f) {
      var cls = f.id === 'none' ? 'md-swatch md-swatch-none' : 'md-swatch';
      var style = f.id === 'none' ? '' : ' style="background-color:' + f.outer + ';"';
      return '<button type="button" class="' + cls + '" data-frame-style="' + f.id + '" title="' + escapeHtml(f.label) + '" aria-label="' + escapeHtml(f.label) + '"' + style + '></button>';
    }).join('');
    frameRow.addEventListener('click', function (e) {
      var b = e.target.closest('[data-frame-style]');
      if (!b) return;
      state.frameStyle = b.getAttribute('data-frame-style');
      syncSwatches();
      scheduleRender();
      scheduleSave();
    });
  }

  function syncSwatches() {
    var matObj = M.getPresetById(M.MAT_COLORS, state.matColor) || M.MAT_COLORS[0];
    $('md-mat-color-name').textContent = matObj.label;
    appEl.querySelectorAll('[data-mat-color]').forEach(function (btn) {
      var active = btn.getAttribute('data-mat-color') === state.matColor;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    });

    var frameObj = M.getPresetById(M.FRAME_STYLES, state.frameStyle) || M.FRAME_STYLES[0];
    $('md-frame-style-name').textContent = frameObj.label;
    appEl.querySelectorAll('[data-frame-style]').forEach(function (btn) {
      var active = btn.getAttribute('data-frame-style') === state.frameStyle;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    });
  }

  /* -----------------------------------------------------------------------
   * Sync DOM Controls From State
   * ----------------------------------------------------------------------- */
  function setSegActive(selector, attr, val) {
    appEl.querySelectorAll(selector).forEach(function (btn) {
      var active = btn.getAttribute(attr) === val;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function syncControlsFromState() {
    setSegActive('[data-unit]', 'data-unit', state.unit);
    setSegActive('[data-mount]', 'data-mount', state.mountStyle);
    setSegActive('[data-img-pos]', 'data-img-pos', state.imgPosMode);
    setSegActive('[data-balance]', 'data-balance', state.balanceMode);
    setSegActive('[data-ply]', 'data-ply', state.ply);
    setSegActive('[data-fit]', 'data-fit', state.photoFit);

    appEl.querySelectorAll('[data-view]').forEach(function (btn) {
      var active = btn.getAttribute('data-view') === state.viewMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    $('md-front-options').hidden = state.viewMode !== 'front';
    $('md-back-legend').hidden = state.viewMode !== 'back';

    $('md-title-input').value = state.title;
    $('md-snap').checked = state.snap;
    $('md-snap-label').textContent = state.unit === 'mm' ? 'Snap to 1 mm' : 'Snap to 1/16"';

    $('md-opt-dims').checked = state.showDimensions;
    $('md-opt-rabbet').checked = state.showRabbet;
    $('md-opt-xray').checked = state.showPaperXray;
    $('md-sample-select').value = state.sampleId;
    syncScaleControls();

    var step = inputStep();
    var numIds = [
      'md-paper-w', 'md-paper-h', 'md-image-w', 'md-image-h',
      'md-img-paper-top', 'md-img-paper-left',
      'md-overlap', 'md-reveal-side', 'md-reveal-top', 'md-reveal-bottom',
      'md-frame-w', 'md-frame-h', 'md-custom-top', 'md-custom-left', 'md-rabbet'
    ];
    numIds.forEach(function (id) {
      $(id).setAttribute('step', step);
    });

    appEl.querySelectorAll('[data-unit-lbl]').forEach(function (el) {
      el.textContent = state.unit;
    });

    $('md-paper-w').value = toInputStr(state.paperW);
    $('md-paper-h').value = toInputStr(state.paperH);
    $('md-image-w').value = toInputStr(state.imageW);
    $('md-image-h').value = toInputStr(state.imageH);
    $('md-img-paper-top').value = toInputStr(state.imgPaperTop);
    $('md-img-paper-left').value = toInputStr(state.imgPaperLeft);
    $('md-img-offset-fields').hidden = state.imgPosMode !== 'custom';
    $('md-overlap').value = toInputStr(state.overlap);
    $('md-reveal-side').value = toInputStr(state.revealSide);
    $('md-reveal-top').value = toInputStr(state.revealTop);
    $('md-reveal-bottom').value = toInputStr(state.revealBottom);
    $('md-frame-w').value = toInputStr(state.frameW);
    $('md-frame-h').value = toInputStr(state.frameH);
    $('md-custom-top').value = toInputStr(state.customTop);
    $('md-custom-left').value = toInputStr(state.customLeft);
    $('md-rabbet').value = toInputStr(state.rabbet);

    $('md-paper-preset').value = state.paperPreset || M.matchPresetId(M.PAPER_PRESETS, state.paperW, state.paperH);
    $('md-frame-preset').value = state.framePreset || M.matchPresetId(M.FRAME_PRESETS, state.frameW, state.frameH);

    $('md-overlap-fields').hidden = state.mountStyle !== 'overlap';
    $('md-reveal-fields').hidden = state.mountStyle !== 'reveal';
    $('md-optical-fields').hidden = state.balanceMode !== 'optical';
    $('md-custom-fields').hidden = state.balanceMode !== 'custom';

    buildOverlapChips();
    syncSwatches();
  }

  /* -----------------------------------------------------------------------
   * Compute, Render Canvas, Update Readouts & Printable Sheet
   * ----------------------------------------------------------------------- */
  function updateAll() {
    lastCalc = M.calculateMat(state);
    var calc = lastCalc;
    var fmtOpts = { unsnapped: !state.snap };

    // Keep bottom-weight slider range tied to actual available vertical margin
    var slider = $('md-bottom-weight');
    var maxW = Math.max(0, calc.u.maxBottomWeight);
    slider.min = '0';
    slider.max = String(M.roundTo(maxW, 3));
    slider.step = inputStep();
    var currentWeightU = Math.min(maxW, calc.u.bottomWeightActual);
    slider.value = String(M.roundTo(currentWeightU, 4));
    $('md-bottom-weight-out').textContent = (currentWeightU > 0 ? '+' : '') + M.formatValue(currentWeightU * unitFactor(), state.unit, fmtOpts).short;

    // HUD Badges
    $('md-hud-frame').textContent = 'FRAME: ' + M.formatValue(calc.mm.frameW, state.unit, fmtOpts).short + ' × ' + M.formatValue(calc.mm.frameH, state.unit, fmtOpts).short;
    $('md-hud-window').textContent = 'WINDOW: ' + M.formatValue(calc.mm.winW, state.unit, fmtOpts).short + ' × ' + M.formatValue(calc.mm.winH, state.unit, fmtOpts).short;
    $('md-hud-ply').textContent = state.ply.toUpperCase();

    var statusBadge = $('md-hud-status');
    statusBadge.classList.remove('is-good', 'is-warn', 'is-alert');
    if (calc.status === 'error') {
      statusBadge.textContent = 'FIX BOUNDS';
      statusBadge.classList.add('is-alert');
    } else if (calc.status === 'warn') {
      statusBadge.textContent = 'CHECK FIT';
      statusBadge.classList.add('is-warn');
    } else {
      statusBadge.textContent = 'CLEAR FIT';
      statusBadge.classList.add('is-good');
    }

    // Immediate inline error / warning strip inside sticky stage
    var inlineAlert = $('md-inline-alert');
    var firstErr = calc.diagnostics.find(function (d) { return d.level === 'error'; });
    var firstWarn = calc.diagnostics.find(function (d) { return d.level === 'warn'; });
    if (firstErr) {
      inlineAlert.textContent = firstErr.text;
      inlineAlert.classList.remove('is-warn');
      inlineAlert.hidden = false;
    } else if (firstWarn) {
      inlineAlert.textContent = firstWarn.text;
      inlineAlert.classList.add('is-warn');
      inlineAlert.hidden = false;
    } else {
      inlineAlert.textContent = '';
      inlineAlert.classList.remove('is-warn');
      inlineAlert.hidden = true;
    }

    // Off-center image remaining paper margin readout & suggestion hint
    var remEl = $('md-img-paper-rem');
    if (remEl) {
      var rTxt = M.formatValue(calc.mm.imgPaperRight, state.unit, fmtOpts).short;
      var bTxt = M.formatValue(calc.mm.imgPaperBottom, state.unit, fmtOpts).short;
      remEl.textContent = 'Remaining paper → Right: ' + rTxt + ' · Bottom: ' + bTxt;
    }
    var sugHint = $('md-suggest-hint');
    if (sugHint && calc.suggestedPosition) {
      sugHint.textContent = calc.suggestedPosition.trimNote;
    }

    scheduleRender();
    if (appEl.classList.contains('is-previewing')) {
      populatePrintSheet();
    }
  }

  var pendingCenterScroll = false;

  function scheduleRender() {
    if (rafId != null) return;
    rafId = window.requestAnimationFrame(function () {
      rafId = null;
      var canvas = $('md-canvas');
      if (!canvas || !lastCalc) return;
      var opts = {
        scaleMode: effectiveScaleMode(),
        monitorPpi: state.monitorPpi
      };
      var metrics;
      if (state.viewMode === 'back') {
        metrics = R.renderBack(canvas, state, lastCalc, opts);
      } else {
        metrics = R.renderFront(canvas, state, lastCalc, uploadedImg, opts);
      }
      var scaleBadge = $('md-hud-scale');
      if (scaleBadge && metrics) {
        scaleBadge.classList.toggle('is-good', metrics.actualMode);
        scaleBadge.textContent = metrics.actualMode
          ? 'SCALE: 100% (1:1)'
          : 'SCALE: ' + metrics.scalePct + '%';
      }
      if (pendingCenterScroll) {
        pendingCenterScroll = false;
        centerStageScroll();
      }
    });
  }

  function populatePrintSheet() {
    if (!lastCalc) lastCalc = M.calculateMat(state);
    var calc = lastCalc;
    var fmtOpts = { unsnapped: !state.snap };

    $('md-sh-title').textContent = state.title.trim() || 'Archival Overmat Cut Sheet';
    var today = new Date();
    $('md-sh-date').textContent = today.toISOString().slice(0, 10);
    $('md-sh-mode').textContent = (state.mountStyle === 'reveal' ? 'Border Reveal' : 'Overmat Overlap') + ' · ' + state.ply.toUpperCase();

    var outerStr = M.formatValue(calc.mm.outerW, state.unit, fmtOpts).short + ' × ' + M.formatValue(calc.mm.outerH, state.unit, fmtOpts).short;
    var winStr = M.formatValue(calc.mm.winW, state.unit, fmtOpts).short + ' × ' + M.formatValue(calc.mm.winH, state.unit, fmtOpts).short;
    var paperStr = M.formatValue(calc.mm.paperW, state.unit, fmtOpts).short + ' × ' + M.formatValue(calc.mm.paperH, state.unit, fmtOpts).short;
    var imgStr = M.formatValue(calc.mm.imageW, state.unit, fmtOpts).short + ' × ' + M.formatValue(calc.mm.imageH, state.unit, fmtOpts).short;

    $('md-sh-specs').innerHTML = [
      { k: 'Frame Size', v: M.formatValue(calc.mm.frameW, state.unit, fmtOpts).short + ' × ' + M.formatValue(calc.mm.frameH, state.unit, fmtOpts).short },
      { k: 'Outer Blank', v: outerStr },
      { k: 'Paper / Image', v: paperStr + ' / ' + imgStr },
      { k: 'Mat Tone / Ply', v: (M.getPresetById(M.MAT_COLORS, state.matColor) || {}).label + ' · ' + state.ply }
    ].map(function (item) {
      return '<div class="md-sh-spec"><div class="md-sh-spec-k">' + escapeHtml(item.k) + '</div><div class="md-sh-spec-v">' + escapeHtml(item.v) + '</div></div>';
    }).join('');

    function row(label, backMm, frontMm) {
      var bv = M.formatValue(backMm, state.unit, fmtOpts);
      var visMm = frontMm - calc.mm.rabbet;
      var visTxt = M.formatValue(visMm, state.unit, fmtOpts).short;
      return '<tr><td>' + escapeHtml(label) + '</td><td class="md-sh-num">' + escapeHtml(bv.primary) + '</td><td>' + escapeHtml(bv.secondary) + '</td><td>' + escapeHtml(visTxt) + '</td></tr>';
    }

    $('md-sh-table').innerHTML =
      '<thead><tr><th>Edge &rarr; Pencil Line</th><th>Primary Stop-Bar</th><th>Alternate Units</th><th>Visible (After Rabbet)</th></tr></thead>' +
      '<tbody>' +
      row('Top Border', calc.mm.backTop, calc.mm.top) +
      row('Bottom Border (Weighted)', calc.mm.backBottom, calc.mm.bottom) +
      row(calc.sidesDiffer ? 'Left on Back (Front Right)' : 'Left Border', calc.mm.backLeft, calc.mm.left) +
      row(calc.sidesDiffer ? 'Right on Back (Front Left)' : 'Right Border', calc.mm.backRight, calc.mm.right) +
      '</tbody>';

    $('md-sh-blueprint').innerHTML = R.buildCutSheetSVG(state, calc);

    var warnItems = calc.diagnostics.filter(function (d) { return d.level === 'error' || d.level === 'warn'; });
    $('md-sh-alerts').innerHTML = warnItems.map(function (d) {
      return '<div class="md-sh-alert-item"><strong>' + (d.level === 'error' ? 'STOP: ' : 'NOTE: ') + '</strong>' + escapeHtml(d.text) + '</div>';
    }).join('');

    $('md-sh-chk-outer').textContent = outerStr;
    $('md-sh-chk-win').textContent = winStr;
  }

  /* -----------------------------------------------------------------------
   * Photo Upload / Drag-and-Drop
   * ----------------------------------------------------------------------- */
  function loadPhotoFile(file) {
    if (!file || !file.type || file.type.indexOf('image/') !== 0) return;
    if (uploadedObjectUrl) {
      URL.revokeObjectURL(uploadedObjectUrl);
      uploadedObjectUrl = null;
    }
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () {
      uploadedObjectUrl = url;
      uploadedImg = img;
      $('md-btn-clear-photo').hidden = false;
      $('md-photo-fit-field').hidden = false;
      if (state.viewMode !== 'front') {
        state.viewMode = 'front';
        syncControlsFromState();
      }
      scheduleRender();
    };
    img.onerror = function () {
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }

  function clearPhoto() {
    if (uploadedObjectUrl) {
      URL.revokeObjectURL(uploadedObjectUrl);
      uploadedObjectUrl = null;
    }
    uploadedImg = null;
    $('md-photo-input').value = '';
    $('md-btn-clear-photo').hidden = true;
    $('md-photo-fit-field').hidden = true;
    scheduleRender();
  }

  function isDesktopViewport() {
    return window.innerWidth > 800;
  }

  function effectiveScaleMode() {
    return (isDesktopViewport() && state.scaleMode === 'actual') ? 'actual' : 'fit';
  }

  function buildScaleRefSelect() {
    var sel = $('md-scale-ref');
    if (!sel) return;
    sel.innerHTML = M.SCALE_REFS.map(function (r) {
      return '<option value="' + r.id + '">' + escapeHtml(r.label) + '</option>';
    }).join('');
  }

  function buildCalibrationUI() {
    var presets = $('md-cal-presets');
    if (!presets) return;
    presets.innerHTML = M.MONITOR_PRESETS.map(function (p) {
      return '<button type="button" class="md-preset-btn" data-cal-ppi="' + p.ppi + '">' + escapeHtml(p.label) + '</button>';
    }).join('');
    presets.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-cal-ppi]');
      if (!btn) return;
      state.monitorPpi = Number(btn.getAttribute('data-cal-ppi'));
      state.monitorCalibrated = true;
      updateCalibrationCard();
      syncScaleControls();
      scheduleRender();
      scheduleSave();
    });
  }

  function updateCalibrationCard() {
    var ppi = M.clamp(Number(state.monitorPpi) || 96, 60, 200);
    var pxPerMm = ppi / M.MM_PER_IN;
    var card = $('md-cal-card');
    if (card) {
      card.style.width = (85.6 * pxPerMm).toFixed(1) + 'px';
      card.style.height = (53.98 * pxPerMm).toFixed(1) + 'px';
    }
    var out = $('md-cal-ppi-out');
    if (out) out.textContent = ppi.toFixed(1) + ' PPI';
    var slider = $('md-cal-slider');
    if (slider) slider.value = String(ppi);

    var ruler = $('md-cal-ruler');
    if (ruler) {
      var maxCm = 10;
      var rw = maxCm * 10 * pxPerMm;
      ruler.style.width = rw.toFixed(1) + 'px';
      var ticks = [];
      for (var mm = 0; mm <= maxCm * 10; mm += 5) {
        var isCm = mm % 10 === 0;
        var left = (mm * pxPerMm).toFixed(2);
        var th = isCm ? 9 : 5;
        ticks.push('<span class="md-cal-tick" style="left:' + left + 'px;height:' + th + 'px;"></span>');
        if (isCm) {
          ticks.push('<span class="md-cal-tick-lbl" style="left:' + left + 'px;">' + (mm / 10) + (mm === 100 ? ' cm' : '') + '</span>');
        }
      }
      ruler.innerHTML = ticks.join('');
    }

    var info = $('md-cal-screen-info');
    if (info) {
      info.textContent = 'Screen: ' + window.screen.width + '×' + window.screen.height + ' CSS px · DPR ' + (window.devicePixelRatio || 1);
    }

    appEl.querySelectorAll('[data-cal-ppi]').forEach(function (b) {
      b.classList.toggle('is-active', Math.abs(Number(b.getAttribute('data-cal-ppi')) - ppi) < 0.6);
    });
  }

  function syncScaleControls() {
    var effMode = effectiveScaleMode();
    appEl.querySelectorAll('[data-scale-mode]').forEach(function (btn) {
      var active = btn.getAttribute('data-scale-mode') === effMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    var frameEl = $('md-stage-frame');
    if (frameEl) frameEl.classList.toggle('is-actual-scale', effMode === 'actual');
    var hint = $('md-scale-pan-hint');
    if (hint) hint.hidden = effMode !== 'actual';

    var ppiLabel = $('md-cal-btn-ppi');
    if (ppiLabel) {
      ppiLabel.textContent = Math.round(state.monitorPpi) + ' PPI' + (state.monitorCalibrated ? ' ✓' : '');
    }
    var refSel = $('md-scale-ref');
    if (refSel) refSel.value = state.scaleRef || 'none';
  }

  function setCalModalOpen(open) {
    var modal = $('md-cal-modal');
    if (!modal) return;
    modal.hidden = !open;
    if (open) {
      document.body.classList.add('md-modal-open');
      updateCalibrationCard();
    } else if (!appEl.classList.contains('is-expanded-preview')) {
      document.body.classList.remove('md-modal-open');
    }
  }

  function centerStageScroll() {
    var frameEl = $('md-stage-frame');
    if (!frameEl || effectiveScaleMode() !== 'actual') return;
    frameEl.scrollLeft = Math.max(0, (frameEl.scrollWidth - frameEl.clientWidth) / 2);
    frameEl.scrollTop = Math.max(0, (frameEl.scrollHeight - frameEl.clientHeight) / 2);
  }

  function setExpandedPreview(expanded) {
    var on = !!expanded;
    appEl.classList.toggle('is-expanded-preview', on);
    document.body.classList.toggle('md-modal-open', on);
    var btn = $('md-btn-expand');
    if (btn) {
      btn.classList.toggle('is-expanded', on);
      btn.setAttribute('aria-expanded', on ? 'true' : 'false');
      btn.setAttribute('aria-label', on ? 'Close full-screen preview' : 'Open full-screen preview of frame and blueprint');
      var icon = btn.querySelector('.md-expand-icon');
      if (icon) icon.textContent = on ? '✕' : '⤢';
      var lbl = $('md-expand-label');
      if (lbl) lbl.textContent = on ? 'Close' : 'Full Screen';
    }
    window.requestAnimationFrame(function () {
      scheduleRender();
    });
  }

  /* -----------------------------------------------------------------------
   * Wire Up Events
   * ----------------------------------------------------------------------- */
  function bindDimInput(id, key, minMm, matchPresetFn) {
    var el = $(id);
    el.addEventListener('input', function () {
      var mm = parseInputMm(el, minMm);
      if (mm == null) return;
      state[key] = mm;
      if (matchPresetFn) matchPresetFn();
      updateAll();
      scheduleSave();
    });
  }

  function init() {
    populatePresetSelect($('md-paper-preset'), M.PAPER_PRESETS, [
      { region: 'na', label: 'Imperial (in)' },
      { region: 'eu', label: 'Metric & ISO (cm)' }
    ]);
    populatePresetSelect($('md-frame-preset'), M.FRAME_PRESETS, [
      { region: 'na', label: 'Imperial (in)' },
      { region: 'eu', label: 'Metric & ISO (cm)' }
    ]);

    buildSwatches();
    buildScaleRefSelect();
    buildCalibrationUI();
    syncControlsFromState();
    updateAll();

    // Unit toggle
    appEl.querySelectorAll('[data-unit]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var nextUnit = btn.getAttribute('data-unit');
        if (nextUnit === state.unit) return;
        state.unit = nextUnit;
        syncControlsFromState();
        updateAll();
        scheduleSave();
      });
    });

    // Snap checkbox
    $('md-snap').addEventListener('change', function (e) {
      state.snap = e.target.checked;
      updateAll();
      scheduleSave();
    });

    // Rotate Portrait <-> Landscape
    $('md-btn-rotate').addEventListener('click', function () {
      var t;
      t = state.paperW; state.paperW = state.paperH; state.paperH = t;
      t = state.imageW; state.imageW = state.imageH; state.imageH = t;
      t = state.frameW; state.frameW = state.frameH; state.frameH = t;
      t = state.customTop; state.customTop = state.customLeft; state.customLeft = t;
      syncControlsFromState();
      updateAll();
      scheduleSave();
    });

    // Reset
    $('md-btn-reset').addEventListener('click', function () {
      state = M.createDefaultState();
      setCalModalOpen(false);
      setExpandedPreview(false);
      appEl.classList.remove('is-previewing');
      $('md-btn-preview').setAttribute('aria-pressed', 'false');
      clearPhoto();
      syncControlsFromState();
      updateAll();
      scheduleSave();
    });

    // Sample print select
    $('md-sample-select').addEventListener('change', function (e) {
      state.sampleId = e.target.value;
      clearPhoto();
      scheduleRender();
      scheduleSave();
    });

    // Photo upload + drag & drop
    $('md-photo-input').addEventListener('change', function (e) {
      if (e.target.files && e.target.files[0]) loadPhotoFile(e.target.files[0]);
    });
    $('md-btn-clear-photo').addEventListener('click', clearPhoto);

    var stageFrame = $('md-stage-frame');
    ['dragenter', 'dragover'].forEach(function (evtName) {
      stageFrame.addEventListener(evtName, function (e) {
        e.preventDefault();
        stageFrame.classList.add('is-dragover');
      });
    });
    ['dragleave', 'drop'].forEach(function (evtName) {
      stageFrame.addEventListener(evtName, function (e) {
        e.preventDefault();
        stageFrame.classList.remove('is-dragover');
      });
    });
    stageFrame.addEventListener('drop', function (e) {
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
        loadPhotoFile(e.dataTransfer.files[0]);
      }
    });

    // View mode tabs (Front / Back Blueprint)
    appEl.querySelectorAll('[data-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.viewMode = btn.getAttribute('data-view');
        syncControlsFromState();
        updateAll();
        scheduleSave();
      });
    });

    // Overlay checkboxes
    $('md-opt-dims').addEventListener('change', function (e) {
      state.showDimensions = e.target.checked;
      scheduleRender();
      scheduleSave();
    });
    $('md-opt-rabbet').addEventListener('change', function (e) {
      state.showRabbet = e.target.checked;
      scheduleRender();
      scheduleSave();
    });
    $('md-opt-xray').addEventListener('change', function (e) {
      state.showPaperXray = e.target.checked;
      scheduleRender();
      scheduleSave();
    });

    // Scale reference object dropdown
    $('md-scale-ref').addEventListener('change', function (e) {
      state.scaleRef = e.target.value;
      if (state.scaleRef !== 'none' && state.viewMode !== 'front') {
        state.viewMode = 'front';
        syncControlsFromState();
      }
      scheduleRender();
      scheduleSave();
    });

    // Desktop Fit / 1:1 Actual scale toggle
    appEl.querySelectorAll('[data-scale-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var next = btn.getAttribute('data-scale-mode');
        state.scaleMode = next === 'actual' ? 'actual' : 'fit';
        if (state.scaleMode === 'actual') pendingCenterScroll = true;
        syncScaleControls();
        scheduleRender();
        scheduleSave();
      });
    });

    // Drag-to-pan in 1:1 Actual scale mode
    var panState = null;
    stageFrame.addEventListener('mousedown', function (e) {
      if (effectiveScaleMode() !== 'actual' || e.button !== 0) return;
      panState = {
        x: e.clientX,
        y: e.clientY,
        left: stageFrame.scrollLeft,
        top: stageFrame.scrollTop
      };
      stageFrame.classList.add('is-panning');
    });
    window.addEventListener('mousemove', function (e) {
      if (!panState) return;
      stageFrame.scrollLeft = panState.left - (e.clientX - panState.x);
      stageFrame.scrollTop = panState.top - (e.clientY - panState.y);
    });
    window.addEventListener('mouseup', function () {
      if (!panState) return;
      panState = null;
      stageFrame.classList.remove('is-panning');
    });

    // Monitor Calibration modal wiring
    $('md-btn-calibrate').addEventListener('click', function () {
      setCalModalOpen(true);
    });
    $('md-cal-close').addEventListener('click', function () {
      setCalModalOpen(false);
    });
    $('md-cal-done').addEventListener('click', function () {
      state.monitorCalibrated = true;
      syncScaleControls();
      scheduleSave();
      setCalModalOpen(false);
    });
    $('md-cal-reset').addEventListener('click', function () {
      state.monitorPpi = 96;
      state.monitorCalibrated = false;
      updateCalibrationCard();
      syncScaleControls();
      scheduleRender();
      scheduleSave();
    });
    $('md-cal-slider').addEventListener('input', function (e) {
      state.monitorPpi = M.clamp(parseFloat(e.target.value) || 96, 60, 200);
      state.monitorCalibrated = true;
      updateCalibrationCard();
      syncScaleControls();
      scheduleRender();
      scheduleSave();
    });
    $('md-cal-modal').addEventListener('click', function (e) {
      if (e.target === $('md-cal-modal')) setCalModalOpen(false);
    });

    // Mobile jump-scroll links + scroll-spy (keeps sticky preview & pill bar aligned)
    var jumpLinks = Array.prototype.slice.call(appEl.querySelectorAll('.md-mobile-jump a[data-jump-target]'));
    var stickyStage = appEl.querySelector('.md-stage-sticky');

    function setActiveJumpLink(id) {
      jumpLinks.forEach(function (link) {
        link.classList.toggle('is-active', link.getAttribute('data-jump-target') === id);
      });
    }

    jumpLinks.forEach(function (link) {
      link.addEventListener('click', function (e) {
        var targetId = link.getAttribute('data-jump-target');
        var targetEl = $(targetId);
        if (!targetEl) return;
        e.preventDefault();
        var stickyH = (stickyStage && window.innerWidth <= 800) ? stickyStage.getBoundingClientRect().height : 0;
        var destY = Math.max(0, targetEl.getBoundingClientRect().top + window.scrollY - stickyH - 10);
        setActiveJumpLink(targetId);
        window.scrollTo({ top: destY, behavior: 'smooth' });
      });
    });

    var spyRaf = null;
    window.addEventListener('scroll', function () {
      if (window.innerWidth > 800 || spyRaf != null || !jumpLinks.length) return;
      spyRaf = window.requestAnimationFrame(function () {
        spyRaf = null;
        var stickyH = stickyStage ? stickyStage.getBoundingClientRect().height : 0;
        var threshold = stickyH + 24;
        var currentId = jumpLinks[0].getAttribute('data-jump-target');
        jumpLinks.forEach(function (link) {
          var id = link.getAttribute('data-jump-target');
          var el = $(id);
          if (el && el.getBoundingClientRect().top <= threshold) {
            currentId = id;
          }
        });
        setActiveJumpLink(currentId);
      });
    }, { passive: true });

    // Title
    $('md-title-input').addEventListener('input', function (e) {
      state.title = e.target.value;
      scheduleSave();
    });

    // Paper preset select
    $('md-paper-preset').addEventListener('change', function (e) {
      var id = e.target.value;
      state.paperPreset = id;
      var p = M.getPresetById(M.PAPER_PRESETS, id);
      if (!p) return;
      var isLandscape = state.paperW > state.paperH;
      state.paperW = isLandscape ? Math.max(p.w, p.h) : Math.min(p.w, p.h);
      state.paperH = isLandscape ? Math.min(p.w, p.h) : Math.max(p.w, p.h);
      // Keep image nicely proportional inside new paper
      state.imageW = M.roundTo(state.paperW * 0.78, 1);
      state.imageH = M.roundTo(state.paperH * 0.78, 1);
      syncControlsFromState();
      updateAll();
      scheduleSave();
    });

    // Frame preset select
    $('md-frame-preset').addEventListener('change', function (e) {
      var id = e.target.value;
      state.framePreset = id;
      var f = M.getPresetById(M.FRAME_PRESETS, id);
      if (!f) return;
      var isLandscape = state.frameW > state.frameH;
      state.frameW = isLandscape ? Math.max(f.w, f.h) : Math.min(f.w, f.h);
      state.frameH = isLandscape ? Math.min(f.w, f.h) : Math.max(f.w, f.h);
      syncControlsFromState();
      updateAll();
      scheduleSave();
    });

    // Quick image size helpers (populate Image W/H and reset to Centered)
    $('md-btn-img-border').addEventListener('click', function () {
      state.imageW = M.roundTo(state.paperW * 0.8, 1);
      state.imageH = M.roundTo(state.paperH * 0.8, 1);
      state.imgPosMode = 'centered';
      syncControlsFromState();
      updateAll();
      scheduleSave();
    });
    $('md-btn-img-full').addEventListener('click', function () {
      state.imageW = state.paperW;
      state.imageH = state.paperH;
      state.imgPosMode = 'centered';
      syncControlsFromState();
      updateAll();
      scheduleSave();
    });

    // Inked image position on paper (Centered vs Off-Center)
    appEl.querySelectorAll('[data-img-pos]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var nextPos = btn.getAttribute('data-img-pos');
        if (nextPos === 'custom' && state.imgPosMode !== 'custom') {
          state.imgPaperTop = Math.max(0, (state.paperH - state.imageH) / 2);
          state.imgPaperLeft = Math.max(0, (state.paperW - state.imageW) / 2);
          state.showPaperXray = true;
        }
        state.imgPosMode = nextPos === 'custom' ? 'custom' : 'centered';
        syncControlsFromState();
        updateAll();
        scheduleSave();
      });
    });
    bindDimInput('md-img-paper-top', 'imgPaperTop', 0);
    bindDimInput('md-img-paper-left', 'imgPaperLeft', 0);
    $('md-btn-img-center-h').addEventListener('click', function () {
      state.imgPaperLeft = Math.max(0, (state.paperW - state.imageW) / 2);
      $('md-img-paper-left').value = toInputStr(state.imgPaperLeft);
      updateAll();
      scheduleSave();
    });
    $('md-btn-suggest-pos').addEventListener('click', function () {
      if (!lastCalc || !lastCalc.suggestedPosition) return;
      var sp = lastCalc.suggestedPosition;
      if (sp.needsHorizontalShift) {
        state.balanceMode = 'custom';
        state.customTop = sp.topMm;
        state.customLeft = sp.leftMm;
      } else {
        state.balanceMode = 'optical';
        state.bottomWeight = sp.bottomWeightMm;
      }
      state.showPaperXray = true;
      syncControlsFromState();
      updateAll();
      scheduleSave();
    });

    // Dimension inputs
    bindDimInput('md-paper-w', 'paperW', 20, function () {
      state.paperPreset = M.matchPresetId(M.PAPER_PRESETS, state.paperW, state.paperH);
      $('md-paper-preset').value = state.paperPreset;
    });
    bindDimInput('md-paper-h', 'paperH', 20, function () {
      state.paperPreset = M.matchPresetId(M.PAPER_PRESETS, state.paperW, state.paperH);
      $('md-paper-preset').value = state.paperPreset;
    });
    bindDimInput('md-image-w', 'imageW', 10);
    bindDimInput('md-image-h', 'imageH', 10);
    bindDimInput('md-overlap', 'overlap', 0);
    bindDimInput('md-reveal-side', 'revealSide', 0);
    bindDimInput('md-reveal-top', 'revealTop', 0);
    bindDimInput('md-reveal-bottom', 'revealBottom', 0);
    bindDimInput('md-frame-w', 'frameW', 40, function () {
      state.framePreset = M.matchPresetId(M.FRAME_PRESETS, state.frameW, state.frameH);
      $('md-frame-preset').value = state.framePreset;
    });
    bindDimInput('md-frame-h', 'frameH', 40, function () {
      state.framePreset = M.matchPresetId(M.FRAME_PRESETS, state.frameW, state.frameH);
      $('md-frame-preset').value = state.framePreset;
    });
    bindDimInput('md-custom-top', 'customTop', 0);
    bindDimInput('md-custom-left', 'customLeft', 0);
    bindDimInput('md-rabbet', 'rabbet', 0);

    // Overlap quick chips
    $('md-overlap-chips').addEventListener('click', function (e) {
      var chip = e.target.closest('[data-overlap-mm]');
      if (!chip) return;
      state.overlap = Number(chip.getAttribute('data-overlap-mm'));
      $('md-overlap').value = toInputStr(state.overlap);
      updateAll();
      scheduleSave();
    });

    // Mount style segmented toggle
    appEl.querySelectorAll('[data-mount]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.mountStyle = btn.getAttribute('data-mount');
        syncControlsFromState();
        updateAll();
        scheduleSave();
      });
    });

    // Balance mode segmented toggle
    appEl.querySelectorAll('[data-balance]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var mode = btn.getAttribute('data-balance');
        if (mode === 'custom' && lastCalc) {
          state.customTop = lastCalc.mm.top;
          state.customLeft = lastCalc.mm.left;
        }
        state.balanceMode = mode;
        syncControlsFromState();
        updateAll();
        scheduleSave();
      });
    });

    // Bottom weight slider & gallery default button
    $('md-bottom-weight').addEventListener('input', function (e) {
      state.bottomWeight = parseFloat(e.target.value) * unitFactor();
      updateAll();
      scheduleSave();
    });
    $('md-btn-gallery-weight').addEventListener('click', function () {
      if (!lastCalc) return;
      state.bottomWeight = lastCalc.mm.suggestedWeight;
      updateAll();
      scheduleSave();
    });

    // Center horizontally in custom mode
    $('md-btn-center-h').addEventListener('click', function () {
      if (!lastCalc) return;
      state.customLeft = ((lastCalc.u.outerW - lastCalc.u.winW) / 2) * unitFactor();
      $('md-custom-left').value = toInputStr(state.customLeft);
      updateAll();
      scheduleSave();
    });

    // Ply & Photo fit
    appEl.querySelectorAll('[data-ply]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.ply = btn.getAttribute('data-ply');
        syncControlsFromState();
        updateAll();
        scheduleSave();
      });
    });
    appEl.querySelectorAll('[data-fit]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.photoFit = btn.getAttribute('data-fit');
        syncControlsFromState();
        scheduleRender();
        scheduleSave();
      });
    });

    // Mobile expanded larger preview toggle
    $('md-btn-expand').addEventListener('click', function () {
      setExpandedPreview(!appEl.classList.contains('is-expanded-preview'));
    });

    // Preview Cut Sheet & Print
    $('md-btn-preview').addEventListener('click', function () {
      setExpandedPreview(false);
      populatePrintSheet();
      appEl.classList.add('is-previewing');
      $('md-btn-preview').setAttribute('aria-pressed', 'true');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    $('md-btn-exit-preview').addEventListener('click', function () {
      appEl.classList.remove('is-previewing');
      $('md-btn-preview').setAttribute('aria-pressed', 'false');
      scheduleRender();
    });
    function triggerPrint() {
      populatePrintSheet();
      window.print();
    }
    $('md-btn-print').addEventListener('click', triggerPrint);
    $('md-btn-print-from-preview').addEventListener('click', triggerPrint);
    window.addEventListener('beforeprint', populatePrintSheet);

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        var calModal = $('md-cal-modal');
        if (calModal && !calModal.hidden) {
          setCalModalOpen(false);
        } else if (appEl.classList.contains('is-expanded-preview')) {
          setExpandedPreview(false);
        } else if (appEl.classList.contains('is-previewing')) {
          appEl.classList.remove('is-previewing');
          $('md-btn-preview').setAttribute('aria-pressed', 'false');
          scheduleRender();
        }
      }
    });

    // Responsive HiDPI redraw
    if (typeof ResizeObserver !== 'undefined') {
      var ro = new ResizeObserver(function () {
        syncScaleControls();
        scheduleRender();
      });
      ro.observe($('md-stage-frame'));
    } else {
      window.addEventListener('resize', function () {
        syncScaleControls();
        scheduleRender();
      });
    }
  }

  init();
})();
