/* Darkroom Print Log — Interactive UI & Archival Print Sheet Renderer
 * Pure ES5 vanilla JS (zero dependencies). Requires DarkroomLogStorage.
 */
(function () {
  'use strict';

  var S = window.DarkroomLogStorage;
  if (!S) return;

  var state = S.createEmptyState();
  var savedPrints = [];
  var userKits = [];
  var saveTimer = null;
  var pendingHashSave = null;
  var safelightOn = false;
  var previewOn = false;
  var marginsCustom = false;
  var undoState = null;
  var blankRestorePending = false;
  var blankFocusBound = false;
  var modalConfirmFn = null;
  var modalOpener = null;

  var ASPECT_META = {
    '4:5': { cls: 'dl-aspect-4-5', label: '4:5 Portrait' },
    '5:4': { cls: 'dl-aspect-5-4', label: '5:4 Landscape' },
    '2:3': { cls: 'dl-aspect-2-3', label: '2:3 Portrait' },
    '3:2': { cls: 'dl-aspect-3-2', label: '3:2 Landscape' },
    '5:7': { cls: 'dl-aspect-5-7', label: '5:7 Portrait' },
    '7:5': { cls: 'dl-aspect-7-5', label: '7:5 Landscape' },
    '1:1': { cls: 'dl-aspect-1-1', label: '1:1 Square' }
  };

  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(val) {
    if (val === null || val === undefined) return '';
    return String(val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function hasClass(el, cls) {
    return el && (' ' + el.className + ' ').indexOf(' ' + cls + ' ') !== -1;
  }

  function setClass(el, cls, active) {
    if (!el) return;
    if (active) {
      if (!hasClass(el, cls)) {
        el.className = el.className ? el.className + ' ' + cls : cls;
      }
    } else if (hasClass(el, cls)) {
      el.className = (' ' + el.className + ' ')
        .replace(' ' + cls + ' ', ' ')
        .replace(/^\s+|\s+$/g, '');
    }
  }

  function getPath(obj, path) {
    var parts = path.split('.');
    var cur = obj;
    for (var i = 0; i < parts.length; i++) {
      if (cur === null || cur === undefined) return undefined;
      cur = cur[parts[i]];
    }
    return cur;
  }

  function setPath(obj, path, value) {
    var parts = path.split('.');
    var cur = obj;
    for (var i = 0; i < parts.length - 1; i++) {
      if (!cur[parts[i]] || typeof cur[parts[i]] !== 'object') {
        cur[parts[i]] = {};
      }
      cur = cur[parts[i]];
    }
    cur[parts[parts.length - 1]] = value;
  }

  /* Formatting helpers (avoid duplicate suffixes like 12ss or 20°C°C) */
  function fmtSecVal(val) {
    var s = String(val || '').trim();
    if (!s) return '\u2014';
    return /(?:sec(?:onds?)?|s)$/i.test(s) ? s : s + 's';
  }

  function fmtTempVal(val, tUnit) {
    var s = String(val || '').trim();
    if (!s) return '\u2014';
    return /(?:\u00b0|\b[CF]\b)/i.test(s) ? s : s + tUnit;
  }

  function fmtHeightVal(val, dUnit) {
    var s = String(val || '').trim();
    if (!s) return '';
    return /^\d+(?:[.,]\d+)?$/.test(s) ? s + ' ' + dUnit : s;
  }

  function isDraftPopulated(st) {
    if (!st) return false;
    var p = st.print || {};
    var e = st.enlarger || {};
    var pa = st.paper || {};
    var ex = st.exposure || {};
    var c = st.chemistry || {};
    var f = st.finishing || {};
    if (p.title || p.negativeId || p.edition || p.filmStock || p.filmFormat || p.filmDev) return true;
    if (e.model || e.lens || e.height || e.carrier || e.imageLength || e.imageHeight) return true;
    if (pa.name || pa.surface || pa.batch || pa.baseTime || pa.splitSoftTime || pa.splitHardTime || pa.preFlashEnabled) return true;
    if (ex.steps && ex.steps.length > 0) return true;
    if (c.stopEnabled || c.dev2Enabled || c.fixerTwoBath || c.washAidEnabled || c.toningEnabled) return true;
    var bKeys = ['dev', 'dev2', 'stop', 'fixer', 'washAid', 'wash', 'toner'];
    for (var i = 0; i < bKeys.length; i++) {
      var b = c[bKeys[i]];
      if (b && (b.chemical || b.dilution || b.temp || b.time || b.agitation || b.notes)) return true;
    }
    if (f.dryingMethod || f.evaluation || f.nextNotes) return true;
    return false;
  }

  /* Banner notifications */
  function showBanner(text, actionLabel, onAction, urlFallback) {
    var banner = $('dl-banner');
    var msg = $('dl-banner-text');
    var act = $('dl-banner-action');
    var urlInput = $('dl-banner-url');
    if (!banner || !msg || !act) return;
    msg.textContent = text;
    if (urlInput) {
      if (urlFallback) {
        urlInput.value = urlFallback;
        urlInput.hidden = false;
      } else {
        urlInput.value = '';
        urlInput.hidden = true;
      }
    }
    if (actionLabel && typeof onAction === 'function') {
      act.textContent = actionLabel;
      act.hidden = false;
      act.onclick = function () {
        onAction();
        banner.hidden = true;
      };
    } else {
      act.hidden = true;
      act.onclick = null;
    }
    banner.hidden = false;
    if (urlFallback && urlInput) {
      setTimeout(function () {
        try { urlInput.focus(); urlInput.select(); } catch (e) {}
      }, 20);
    }
  }

  function hideBanner() {
    var banner = $('dl-banner');
    var urlInput = $('dl-banner-url');
    if (banner) banner.hidden = true;
    if (urlInput) {
      urlInput.value = '';
      urlInput.hidden = true;
    }
  }

  /* Undo helper for destructive actions */
  function pushUndo() {
    undoState = {
      data: S.deepClone(S.normalizeState(state)),
      marginsCustom: marginsCustom
    };
  }

  function showUndoBanner(message) {
    showBanner(message, 'Undo', function () {
      if (!undoState) return;
      state = S.normalizeState(undoState.data);
      marginsCustom = Boolean(undoState.marginsCustom);
      undoState = null;
      syncFormFromState();
      flushSave();
      showBanner('Previous draft restored.');
    });
  }

  /* Darkroom-safe in-page modal (replaces native white confirm / prompt) */
  function closeModal() {
    var modal = $('dl-modal');
    if (!modal) return;
    modal.hidden = true;
    modalConfirmFn = null;
    if (modalOpener && typeof modalOpener.focus === 'function') {
      try { modalOpener.focus(); } catch (e) {}
    }
    modalOpener = null;
  }

  function openModal(opts) {
    var modal = $('dl-modal');
    var titleEl = $('dl-modal-title');
    var msgEl = $('dl-modal-msg');
    var inpEl = $('dl-modal-input');
    var confirmBtn = $('dl-modal-confirm');
    if (!modal || !titleEl || !msgEl || !inpEl || !confirmBtn) {
      if (opts && typeof opts.onConfirm === 'function') {
        opts.onConfirm(opts.inputDefault || '');
      }
      return;
    }
    modalOpener = document.activeElement;
    titleEl.textContent = opts.title || 'Confirm';
    msgEl.textContent = opts.message || '';
    confirmBtn.textContent = opts.confirmLabel || 'Confirm';
    setClass(confirmBtn, 'dl-btn-danger', Boolean(opts.danger));
    setClass(confirmBtn, 'dl-btn-primary', !opts.danger);
    if (opts.input) {
      inpEl.value = opts.inputDefault || '';
      inpEl.placeholder = opts.inputPlaceholder || '';
      inpEl.hidden = false;
    } else {
      inpEl.value = '';
      inpEl.hidden = true;
    }
    modalConfirmFn = opts.onConfirm || null;
    modal.hidden = false;
    setTimeout(function () {
      if (opts.input) {
        try { inpEl.focus(); inpEl.select(); } catch (e) {}
      } else {
        try { confirmBtn.focus(); } catch (e) {}
      }
    }, 10);
  }

  /* Storage helpers with explicit error reporting & flush-on-hide */
  function warnStorageFailure() {
    var status = $('dl-save-status');
    if (status) status.textContent = 'Save failed';
    showBanner('Browser storage is full or blocked. Use Export JSON or Copy Link to keep your work.');
  }

  function flushSave() {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    var ok = S.saveDraft(state);
    var status = $('dl-save-status');
    if (status) {
      status.textContent = ok ? 'Draft saved' : 'Storage unavailable';
    }
    return ok;
  }

  function scheduleSave() {
    var status = $('dl-save-status');
    if (status) status.textContent = 'Saving\u2026';
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      saveTimer = null;
      var ok = S.saveDraft(state);
      if (status) {
        status.textContent = ok ? 'Draft saved' : 'Storage unavailable';
      }
    }, 250);
  }

  function updateActivePrintIndicator() {
    var el = $('dl-active-print-state');
    if (!el) return;
    if (state.id) {
      for (var i = 0; i < savedPrints.length; i++) {
        if (savedPrints[i].id === state.id) {
          var t = (savedPrints[i].data.print && savedPrints[i].data.print.title) || 'Untitled Print';
          if (t.length > 22) t = t.slice(0, 21) + '\u2026';
          el.textContent = 'Archived: ' + t;
          setClass(el, 'is-archived', true);
          return;
        }
      }
    }
    el.textContent = 'Unarchived draft';
    setClass(el, 'is-archived', false);
  }

  function maybeRenderPreview() {
    if (previewOn) {
      renderPrintSheet(state, { blank: false });
    }
  }

  function copyText(text, successMsg) {
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try {
        ok = document.execCommand('copy');
      } catch (e) {
        ok = false;
      }
      document.body.removeChild(ta);
      if (ok) {
        showBanner(successMsg);
      } else {
        showBanner('Clipboard blocked \u2014 copy the full link below:', null, null, text);
      }
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showBanner(successMsg);
      }, fallback);
    } else {
      fallback();
    }
  }

  function downloadFile(filename, content, mime) {
    var blob = new Blob([content], { type: mime || 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function slugify(str) {
    return String(str || 'darkroom-print')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'darkroom-print';
  }

  /* Live calculation readouts (Split-Grade pass-aware) */
  function resolveStepBaseSecondsFor(st, step) {
    var base = S.getEffectiveBaseSeconds(st);
    if (base.mode === 'split') {
      var p = step && step.pass;
      if (p === 'soft' && base.soft !== null) return base.soft;
      if (p === 'hard' && base.hard !== null) return base.hard;
      return base.total;
    }
    return base.single;
  }

  function formatStepCalc(step) {
    if (state.units.timing !== 'stop') return '';
    var baseSec = resolveStepBaseSecondsFor(state, step);
    var res = S.computeFStopSeconds(baseSec, step.action, step.amount);
    return res ? res : '';
  }

  function updateStepCalcBadges() {
    var rows = $('dl-db-rows');
    if (!rows) return;
    var badges = rows.querySelectorAll('[data-step-calc]');
    for (var i = 0; i < badges.length; i++) {
      var idx = parseInt(badges[i].getAttribute('data-step-calc'), 10);
      var step = state.exposure.steps[idx];
      if (!step) continue;
      var txt = formatStepCalc(step);
      badges[i].textContent = txt ? '\u2248 ' + txt : '';
      badges[i].hidden = !txt;
    }
  }

  var STOP_CHIPS = ['1/6', '1/4', '1/3', '1/2', '2/3', '1'];

  function parseStepAmountMagnitude(amountStr, isStop) {
    if (amountStr === null || amountStr === undefined) return '';
    var s = String(amountStr).trim().replace(/^[\+\-\u2212]\s*/, '');
    if (!isStop) {
      s = s.replace(/\s*(?:sec(?:onds?)?|s)$/i, '');
    }
    return s.trim();
  }

  function formatStepAmountFromMagnitude(action, magStr, isStop) {
    var clean = parseStepAmountMagnitude(magStr, isStop);
    if (!clean) return '';
    var sign = action === 'Dodge' ? '-' : '+';
    if (isStop) return sign + clean;
    return sign + clean + 's';
  }

  function syncRowStopChips(tr, mag) {
    if (!tr) return;
    var chips = tr.querySelectorAll('[data-step-stop]');
    for (var i = 0; i < chips.length; i++) {
      setClass(chips[i], 'is-active', mag !== '' && chips[i].getAttribute('data-step-stop') === mag);
    }
  }

  function updateStepRowInPlace(tr, idx, step) {
    if (!tr || !step) return;
    var isDodge = step.action === 'Dodge';
    var badge = tr.querySelector('.dl-step-badge');
    if (badge) {
      badge.textContent = (isDodge ? '-' : '+') + (idx + 1);
      setClass(badge, 'is-dodge', isDodge);
      setClass(badge, 'is-burn', !isDodge);
    }
    var signBtn = tr.querySelector('[data-step-sign]');
    if (signBtn) {
      signBtn.innerHTML = isDodge ? '&minus;' : '+';
      setClass(signBtn, 'is-dodge', isDodge);
      setClass(signBtn, 'is-burn', !isDodge);
      signBtn.setAttribute('aria-label', isDodge ? 'Dodge (minus) — click to switch to Burn' : 'Burn (plus) — click to switch to Dodge');
    }
    var actionSel = tr.querySelector('[data-step-field="action"]');
    if (actionSel && actionSel.value !== step.action) {
      actionSel.value = step.action;
    }
    var amtInput = tr.querySelector('[data-step-mag]');
    var isStop = state.units.timing === 'stop';
    if (amtInput) {
      amtInput.placeholder = isStop
        ? (isDodge ? '1/3' : '1/2')
        : (isDodge ? '3.0' : '6.0');
    }
    syncRowStopChips(tr, parseStepAmountMagnitude(step.amount, isStop));
    updateStepCalcBadges();
  }

  function updateOptionalGroupBadges() {
    var groups = document.querySelectorAll('details.dl-optional[data-opt-group]');
    for (var i = 0; i < groups.length; i++) {
      var g = groups[i];
      var key = g.getAttribute('data-opt-group');
      var count = 0;
      if (key === 'id') {
        if (String(state.print.edition || '').trim()) count++;
        if (String(state.print.filmStock || '').trim()) count++;
        if (String(state.print.filmFormat || '').trim()) count++;
        if (String(state.print.filmDev || '').trim()) count++;
      } else if (key === 'enlarger') {
        if (String(state.enlarger.model || '').trim()) count++;
        if (String(state.enlarger.lens || '').trim()) count++;
        if (String(state.enlarger.carrier || '').trim()) count++;
        if (String(state.enlarger.imageLength || '').trim()) count++;
        if (String(state.enlarger.imageHeight || '').trim()) count++;
        if (String(state.enlarger.marginTop || '').trim()
          || String(state.enlarger.marginBottom || '').trim()
          || String(state.enlarger.marginLeft || '').trim()
          || String(state.enlarger.marginRight || '').trim()) count++;
      } else if (key === 'paper') {
        if (String(state.paper.surface || '').trim()) count++;
        if (String(state.paper.batch || '').trim()) count++;
        if (state.paper.preFlashEnabled) count++;
      } else if (key === 'finishing') {
        if (String(state.finishing.dryingMethod || '').trim()) count++;
        if (String(state.finishing.evaluation || '').trim()) count++;
      }
      var badge = g.querySelector('.dl-opt-count');
      if (badge) {
        badge.textContent = count > 0 ? '(' + count + ' filled)' : '';
        badge.hidden = count === 0;
      }
    }
  }

  /* Update conditional panels, units, segmented buttons & chips */
  function syncVisibilityAndUnits() {
    var isSplit = state.paper.contrastMode === 'split';
    var singlePane = $('dl-contrast-single');
    var splitPane = $('dl-contrast-split');
    var gradeLabel = $('dl-filter-grade-label');
    if (singlePane) singlePane.hidden = isSplit;
    if (splitPane) splitPane.hidden = !isSplit;
    if (gradeLabel) {
      gradeLabel.textContent = state.paper.contrastMode === 'graded' ? 'Paper Grade' : 'Contrast Grade / Filter';
    }

    var pfFields = $('dl-preflash-fields');
    if (pfFields) pfFields.hidden = !state.paper.preFlashEnabled;

    var stopRow = $('dl-row-stop');
    if (stopRow) stopRow.hidden = !state.chemistry.stopEnabled;

    var dev2Row = $('dl-row-dev2');
    if (dev2Row) dev2Row.hidden = !state.chemistry.dev2Enabled;

    var washAidRow = $('dl-row-washaid');
    if (washAidRow) washAidRow.hidden = !state.chemistry.washAidEnabled;

    var tonerRow = $('dl-row-toner');
    if (tonerRow) tonerRow.hidden = !state.chemistry.toningEnabled;

    var fixerTag = $('dl-fixer-tag');
    if (fixerTag) fixerTag.hidden = !state.chemistry.fixerTwoBath;

    var fixerX2 = $('dl-fixer-x2');
    if (fixerX2) fixerX2.hidden = !state.chemistry.fixerTwoBath;

    /* Unit labels */
    var tempLabels = document.querySelectorAll('.dl-temp-unit');
    for (var t = 0; t < tempLabels.length; t++) {
      tempLabels[t].textContent = state.units.temp === 'F' ? '\u00b0F' : '\u00b0C';
    }
    var dimLabels = document.querySelectorAll('.dl-dim-unit');
    for (var d = 0; d < dimLabels.length; d++) {
      dimLabels[d].textContent = state.units.dim === 'cm' ? 'cm' : 'in';
    }

    var paperChipGroups = document.querySelectorAll('[data-paper-chips]');
    for (var pg = 0; pg < paperChipGroups.length; pg++) {
      paperChipGroups[pg].hidden = paperChipGroups[pg].getAttribute('data-paper-chips') !== state.units.dim;
    }

    var amountTh = $('dl-db-amount-th');
    var timingHint = $('dl-timing-hint');
    if (state.units.timing === 'stop') {
      if (amountTh) amountTh.textContent = 'Amount (f-stops)';
      if (timingHint) timingHint.textContent = 'Timing mode: f-Stops (enter e.g. +1/3, -1/2, \u2153; seconds auto-computed)';
    } else {
      if (amountTh) amountTh.textContent = 'Amount (sec)';
      if (timingHint) timingHint.textContent = 'Timing mode: Seconds (toggle Seconds / f-Stops above)';
    }

    /* Unit buttons active state */
    var tempBtns = document.querySelectorAll('[data-unit-temp]');
    for (var i = 0; i < tempBtns.length; i++) {
      var activeT = tempBtns[i].getAttribute('data-unit-temp') === state.units.temp;
      setClass(tempBtns[i], 'is-active', activeT);
      tempBtns[i].setAttribute('aria-pressed', activeT ? 'true' : 'false');
    }
    var dimBtns = document.querySelectorAll('[data-unit-dim]');
    for (var j = 0; j < dimBtns.length; j++) {
      var activeD = dimBtns[j].getAttribute('data-unit-dim') === state.units.dim;
      setClass(dimBtns[j], 'is-active', activeD);
      dimBtns[j].setAttribute('aria-pressed', activeD ? 'true' : 'false');
    }
    var timBtns = document.querySelectorAll('[data-unit-timing]');
    for (var k = 0; k < timBtns.length; k++) {
      var activeTm = timBtns[k].getAttribute('data-unit-timing') === state.units.timing;
      setClass(timBtns[k], 'is-active', activeTm);
      timBtns[k].setAttribute('aria-pressed', activeTm ? 'true' : 'false');
    }

    /* Segmented field buttons */
    var fieldSegs = document.querySelectorAll('[data-field-seg]');
    for (var m = 0; m < fieldSegs.length; m++) {
      var path = fieldSegs[m].getAttribute('data-field-seg');
      var segVal = fieldSegs[m].getAttribute('data-seg-val');
      var isAct = String(getPath(state, path) || '') === segVal;
      setClass(fieldSegs[m], 'is-active', isAct);
      fieldSegs[m].setAttribute('aria-pressed', isAct ? 'true' : 'false');
    }

    syncChips();
    updateStepCalcBadges();
    updateOptionalGroupBadges();
    updateActivePrintIndicator();
  }

  function syncChips() {
    var groups = document.querySelectorAll('[data-chip-target]');
    for (var i = 0; i < groups.length; i++) {
      var target = groups[i].getAttribute('data-chip-target');
      var cur = String(getPath(state, target) || '').trim();
      var chips = groups[i].querySelectorAll('[data-chip-value]');
      for (var j = 0; j < chips.length; j++) {
        var cv = chips[j].getAttribute('data-chip-value');
        setClass(chips[j], 'is-active', cur !== '' && cur === cv);
      }
    }
  }

  function updateMarginsStatus(text, isWarn, showRecenter) {
    var statusEl = $('dl-margins-status');
    var recenterBtn = $('dl-btn-recenter');
    if (statusEl) {
      statusEl.textContent = text;
      setClass(statusEl, 'is-warn', Boolean(isWarn));
    }
    if (recenterBtn) {
      recenterBtn.hidden = !showRecenter;
    }
  }

  function setMarginInputsFromState() {
    var mKeys = ['marginTop', 'marginBottom', 'marginLeft', 'marginRight'];
    for (var i = 0; i < mKeys.length; i++) {
      var el = document.querySelector('[data-bind="enlarger.' + mKeys[i] + '"]');
      if (el) el.value = String(state.enlarger[mKeys[i]] || '');
    }
  }

  function recalculateCenteredMargins(clearOnlyWhenBothEmpty) {
    var res = S.computeCenteredMargins(
      state.enlarger.paperSize,
      state.enlarger.imageLength,
      state.enlarger.imageHeight,
      state.units.dim
    );
    if (!res) {
      var bothEmpty = !String(state.enlarger.imageLength || '').trim() && !String(state.enlarger.imageHeight || '').trim();
      if (clearOnlyWhenBothEmpty && bothEmpty && !marginsCustom) {
        state.enlarger.marginTop = '';
        state.enlarger.marginBottom = '';
        state.enlarger.marginLeft = '';
        state.enlarger.marginRight = '';
        setMarginInputsFromState();
      }
      updateMarginsStatus(marginsCustom ? 'Custom margins' : 'Enter width & height to auto-center', false, false);
      return;
    }
    if (res.overflow) {
      updateMarginsStatus('Image exceeds paper sheet', true, false);
      return;
    }
    state.enlarger.marginTop = res.top;
    state.enlarger.marginBottom = res.bottom;
    state.enlarger.marginLeft = res.left;
    state.enlarger.marginRight = res.right;
    marginsCustom = false;
    setMarginInputsFromState();
    updateMarginsStatus('Auto-centered', false, false);
  }

  function syncMarginsStatusFromState() {
    var res = S.computeCenteredMargins(
      state.enlarger.paperSize,
      state.enlarger.imageLength,
      state.enlarger.imageHeight,
      state.units.dim
    );
    if (!res) {
      var anyMargin = state.enlarger.marginTop || state.enlarger.marginBottom || state.enlarger.marginLeft || state.enlarger.marginRight;
      marginsCustom = Boolean(anyMargin);
      updateMarginsStatus(anyMargin ? 'Custom margins' : 'Enter width & height to auto-center', false, false);
      return;
    }
    if (res.overflow) {
      updateMarginsStatus('Image exceeds paper sheet', true, false);
      return;
    }
    var matches = String(state.enlarger.marginTop || '') === res.top
      && String(state.enlarger.marginBottom || '') === res.bottom
      && String(state.enlarger.marginLeft || '') === res.left
      && String(state.enlarger.marginRight || '') === res.right;
    if (matches) {
      marginsCustom = false;
      updateMarginsStatus('Auto-centered', false, false);
    } else {
      marginsCustom = true;
      updateMarginsStatus('Custom margins', false, true);
    }
  }

  function renderDbRows() {
    var tbody = $('dl-db-rows');
    var emptyEl = $('dl-db-empty');
    var wrapEl = $('dl-db-table-wrap');
    if (!tbody) return;
    var steps = state.exposure.steps;
    if (emptyEl) emptyEl.hidden = steps.length > 0;
    if (wrapEl) wrapEl.hidden = steps.length === 0;
    if (steps.length === 0) {
      tbody.innerHTML = '';
      return;
    }
    var isStop = state.units.timing === 'stop';
    var isSplit = state.paper.contrastMode === 'split';
    var softLbl = state.paper.splitSoftGrade ? 'Soft (G' + state.paper.splitSoftGrade + ')' : 'Soft';
    var hardLbl = state.paper.splitHardGrade ? 'Hard (G' + state.paper.splitHardGrade + ')' : 'Hard';
    var html = '';

    for (var i = 0; i < steps.length; i++) {
      var st = steps[i];
      var isDodge = st.action === 'Dodge';
      var prefix = isDodge ? '-' : '+';
      var mag = parseStepAmountMagnitude(st.amount, isStop);
      var calcTxt = formatStepCalc(st);
      var passVal = st.pass === 'soft' || st.pass === 'hard' ? st.pass : 'base';
      var passSelect = isSplit
        ? '<select class="dl-select dl-select-sm dl-step-pass" data-step-field="pass" aria-label="Step ' + (i + 1) + ' split-grade pass">'
          + '<option value="base"' + (passVal === 'base' ? ' selected' : '') + '>Base (Total)</option>'
          + '<option value="soft"' + (passVal === 'soft' ? ' selected' : '') + '>' + escapeHtml(softLbl) + '</option>'
          + '<option value="hard"' + (passVal === 'hard' ? ' selected' : '') + '>' + escapeHtml(hardLbl) + '</option>'
          + '</select>'
        : '';

      var stopChipsHtml = '';
      if (isStop) {
        stopChipsHtml = '<div class="dl-stop-chips" aria-label="Quick f-stop increments">';
        for (var sc = 0; sc < STOP_CHIPS.length; sc++) {
          var sv = STOP_CHIPS[sc];
          stopChipsHtml += '<button type="button" class="dl-stop-chip' + (mag === sv ? ' is-active' : '') + '" data-step-stop="' + sv + '">' + sv + '</button>';
        }
        stopChipsHtml += '</div>';
      }

      var amountWidget = '<div class="dl-amount-compound">'
        + '<button type="button" class="dl-sign-btn ' + (isDodge ? 'is-dodge' : 'is-burn') + '" data-step-sign="1" title="Toggle Burn (+) / Dodge (\u2212)" aria-label="' + (isDodge ? 'Dodge (minus) \u2014 click to switch to Burn' : 'Burn (plus) \u2014 click to switch to Dodge') + '">' + (isDodge ? '&minus;' : '+') + '</button>'
        + '<input type="text" class="dl-input dl-input-sm dl-mono" data-step-mag="1" inputmode="decimal" value="' + escapeHtml(mag) + '" placeholder="' + (isStop ? (isDodge ? '1/3' : '1/2') : (isDodge ? '3.0' : '6.0')) + '" aria-label="Step ' + (i + 1) + ' amount">'
        + (isStop ? '' : '<span class="dl-unit-affix">s</span>')
        + '</div>'
        + stopChipsHtml;

      html += '<tr data-step-idx="' + i + '">'
        + '<td class="dl-step-badge-cell"><span class="dl-step-badge ' + (isDodge ? 'is-dodge' : 'is-burn') + '">' + prefix + (i + 1) + '</span></td>'
        + '<td><select class="dl-select dl-select-sm" data-step-field="action" aria-label="Step ' + (i + 1) + ' action">'
        + '<option value="Burn"' + (!isDodge ? ' selected' : '') + '>Burn (+)</option>'
        + '<option value="Dodge"' + (isDodge ? ' selected' : '') + '>Dodge (&minus;)</option>'
        + '</select></td>'
        + '<td><input type="text" class="dl-input dl-input-sm" data-step-field="area" value="' + escapeHtml(st.area) + '" placeholder="e.g., Upper sky" aria-label="Step ' + (i + 1) + ' area"></td>'
        + '<td><div class="dl-amount-cell">'
        + amountWidget
        + passSelect
        + '<span class="dl-calc-chip" data-step-calc="' + i + '"' + (calcTxt ? '' : ' hidden') + '>' + (calcTxt ? '\u2248 ' + escapeHtml(calcTxt) : '') + '</span>'
        + '</div></td>'
        + '<td><textarea class="dl-textarea dl-db-technique" rows="2" data-step-field="technique" placeholder="Filter grade, wand/card, feathering height, edge burn or sequence notes\u2026" aria-label="Step ' + (i + 1) + ' technique">' + escapeHtml(st.technique) + '</textarea></td>'
        + '<td class="dl-step-actions">'
        + '<button type="button" class="dl-icon-btn" data-step-op="up" title="Move up" aria-label="Move step ' + (i + 1) + ' up"' + (i === 0 ? ' disabled' : '') + '>&uarr;</button>'
        + '<button type="button" class="dl-icon-btn" data-step-op="down" title="Move down" aria-label="Move step ' + (i + 1) + ' down"' + (i === steps.length - 1 ? ' disabled' : '') + '>&darr;</button>'
        + '<button type="button" class="dl-icon-btn dl-icon-danger" data-step-op="del" title="Delete step" aria-label="Delete step ' + (i + 1) + '">&times;</button>'
        + '</td>'
        + '</tr>';
    }
    tbody.innerHTML = html;
  }

  function syncCompoundInputs() {
    var dils = document.querySelectorAll('[data-bind-dilution]');
    for (var i = 0; i < dils.length; i++) {
      var dVal = getPath(state, dils[i].getAttribute('data-bind-dilution'));
      dils[i].value = S.parseDilutionNumber(dVal);
    }
    var times = document.querySelectorAll('[data-bind-time]');
    for (var j = 0; j < times.length; j++) {
      var tVal = getPath(state, times[j].getAttribute('data-bind-time'));
      var parts = S.parseBathTimeParts(tVal);
      times[j].value = times[j].getAttribute('data-time-part') === 'sec' ? parts.sec : parts.min;
    }
    var fstops = document.querySelectorAll('[data-bind-fstop]');
    for (var k = 0; k < fstops.length; k++) {
      var fVal = getPath(state, fstops[k].getAttribute('data-bind-fstop'));
      fstops[k].value = S.parseFStopNumber(fVal);
    }
  }

  function syncFormFromState() {
    var bound = document.querySelectorAll('[data-bind]');
    for (var i = 0; i < bound.length; i++) {
      var el = bound[i];
      var val = getPath(state, el.getAttribute('data-bind'));
      el.value = val !== undefined && val !== null ? String(val) : '';
    }
    var bools = document.querySelectorAll('[data-bind-bool]');
    for (var j = 0; j < bools.length; j++) {
      var bel = bools[j];
      bel.checked = Boolean(getPath(state, bel.getAttribute('data-bind-bool')));
    }
    syncCompoundInputs();
    renderDbRows();
    syncVisibilityAndUnits();
    syncMarginsStatusFromState();
    maybeRenderPreview();
  }

  /* Kit dropdown & archive drawer rendering */
  function getAllKits() {
    var combined = [];
    for (var i = 0; i < S.BUILTIN_KITS.length; i++) {
      combined.push(S.BUILTIN_KITS[i]);
    }
    for (var j = 0; j < userKits.length; j++) {
      combined.push(userKits[j]);
    }
    return combined;
  }

  function renderKitDropdown() {
    var sel = $('dl-kit-select');
    if (!sel) return;
    var kits = getAllKits();
    var prev = sel.value;
    var html = '<option value="">Choose a kit&hellip;</option>';
    for (var i = 0; i < kits.length; i++) {
      html += '<option value="' + escapeHtml(kits[i].id) + '">' + escapeHtml(kits[i].name) + '</option>';
    }
    sel.innerHTML = html;
    if (prev) sel.value = prev;
  }

  function renderArchiveCount() {
    var badge = $('dl-archive-count');
    if (badge) badge.textContent = String(savedPrints.length);
  }

  function renderPrintsList() {
    var container = $('dl-prints-list');
    if (!container) return;
    var qEl = $('dl-prints-search');
    var q = qEl ? qEl.value.trim().toLowerCase() : '';
    var filtered = [];
    for (var i = 0; i < savedPrints.length; i++) {
      var p = savedPrints[i];
      var title = (p.data.print && p.data.print.title) || '';
      var neg = (p.data.print && p.data.print.negativeId) || '';
      if (!q || title.toLowerCase().indexOf(q) !== -1 || neg.toLowerCase().indexOf(q) !== -1) {
        filtered.push(p);
      }
    }

    if (filtered.length === 0) {
      container.innerHTML = '<div class="dl-empty-state">'
        + (savedPrints.length === 0
          ? 'No prints saved in this browser yet. Click <strong>Save Current Print</strong> to archive this sheet.'
          : 'No saved prints match your filter.')
        + '</div>';
      return;
    }

    var html = '';
    for (var j = 0; j < filtered.length; j++) {
      var item = filtered[j];
      var pd = item.data.print || {};
      var label = pd.title || 'Untitled Print';
      var metaParts = [];
      if (pd.negativeId) metaParts.push(pd.negativeId);
      if (pd.date) metaParts.push(pd.date);
      if (pd.status) metaParts.push(pd.status);
      html += '<div class="dl-list-item">'
        + '<div class="dl-list-meta">'
        + '<div class="dl-list-title">' + escapeHtml(label) + (state.id === item.id ? ' <span class="dl-active-pill">Active</span>' : '') + '</div>'
        + '<div class="dl-list-sub">' + escapeHtml(metaParts.join(' \u00b7 ') || 'No metadata') + '</div>'
        + '</div>'
        + '<div class="dl-list-actions">'
        + '<button type="button" class="dl-btn dl-btn-sm" data-print-op="load" data-id="' + escapeHtml(item.id) + '">Load</button>'
        + '<button type="button" class="dl-btn dl-btn-sm" data-print-op="dup" data-id="' + escapeHtml(item.id) + '">Duplicate</button>'
        + '<button type="button" class="dl-btn dl-btn-sm" data-print-op="link" data-id="' + escapeHtml(item.id) + '">Link</button>'
        + '<button type="button" class="dl-btn dl-btn-sm" data-print-op="json" data-id="' + escapeHtml(item.id) + '">JSON</button>'
        + '<button type="button" class="dl-btn dl-btn-sm dl-btn-danger" data-print-op="del" data-id="' + escapeHtml(item.id) + '">Delete</button>'
        + '</div>'
        + '</div>';
    }
    container.innerHTML = html;
  }

  function renderKitsList() {
    var container = $('dl-kits-list');
    if (!container) return;
    var kits = getAllKits();
    var html = '';
    for (var i = 0; i < kits.length; i++) {
      var k = kits[i];
      var subParts = [];
      if (k.data.enlarger && k.data.enlarger.model) subParts.push(k.data.enlarger.model);
      if (k.data.paper && k.data.paper.name) subParts.push(k.data.paper.name);
      if (k.data.chemistry && k.data.chemistry.dev && k.data.chemistry.dev.chemical) subParts.push(k.data.chemistry.dev.chemical);
      html += '<div class="dl-list-item">'
        + '<div class="dl-list-meta">'
        + '<div class="dl-list-title">' + escapeHtml(k.name) + (k.builtin ? ' <span class="dl-active-pill">Starter</span>' : '') + '</div>'
        + '<div class="dl-list-sub">' + escapeHtml(subParts.join(' \u00b7 ') || 'Custom preset') + '</div>'
        + '</div>'
        + '<div class="dl-list-actions">'
        + '<button type="button" class="dl-btn dl-btn-sm" data-kit-op="apply" data-id="' + escapeHtml(k.id) + '">Apply</button>'
        + '<button type="button" class="dl-btn dl-btn-sm" data-kit-op="link" data-id="' + escapeHtml(k.id) + '">Copy Link</button>'
        + (k.builtin ? '' : '<button type="button" class="dl-btn dl-btn-sm dl-btn-danger" data-kit-op="del" data-id="' + escapeHtml(k.id) + '">Delete</button>')
        + '</div>'
        + '</div>';
    }
    container.innerHTML = html;
  }

  /* Archival Print Sheet Renderer (fits single US Letter & A4 page) */
  function renderFieldVal(val, blank) {
    if (blank || !String(val || '').trim()) {
      return '<span class="dl-sh-blank">&nbsp;</span>';
    }
    return escapeHtml(val);
  }

  function renderPrintSheet(sheetState, opts) {
    var sheet = $('dl-print-sheet');
    if (!sheet) return;
    var blank = Boolean(opts && opts.blank);
    var st = sheetState || state;
    var tUnit = st.units.temp === 'F' ? '\u00b0F' : '\u00b0C';
    var dUnit = st.units.dim === 'cm' ? 'cm' : 'in';

    /* 1. Header Band */
    var statusPart = blank ? '' : (st.print.edition && st.print.status
      ? st.print.edition + ' \u00b7 ' + st.print.status
      : (st.print.edition || st.print.status));

    var headerHtml = '<header class="dl-sh-head">'
      + '<div class="dl-sh-head-top">'
      + '<span class="dl-sh-kicker">B&amp;W Silver Gelatin &middot; Archival Darkroom Print Record</span>'
      + '<span class="dl-sh-neg">NEG ID: ' + (blank || !st.print.negativeId ? '<span class="dl-sh-line-inline">&nbsp;</span>' : '<strong>' + escapeHtml(st.print.negativeId) + '</strong>') + '</span>'
      + '</div>'
      + '<div class="dl-sh-title-row">'
      + '<div class="dl-sh-title">' + (blank || !st.print.title ? '<span class="dl-sh-title-line">Print Title:</span>' : escapeHtml(st.print.title)) + '</div>'
      + '</div>'
      + '<div class="dl-sh-meta-grid">'
      + '<div><span class="dl-sh-lbl">Date</span><span class="dl-sh-val">' + renderFieldVal(st.print.date, blank) + '</span></div>'
      + '<div><span class="dl-sh-lbl">Edition / Status</span><span class="dl-sh-val">' + renderFieldVal(statusPart, blank) + '</span></div>'
      + '<div><span class="dl-sh-lbl">Film &amp; Format</span><span class="dl-sh-val">' + renderFieldVal([st.print.filmStock, st.print.filmFormat].filter(Boolean).join(' \u00b7 '), blank) + '</span></div>'
      + '<div><span class="dl-sh-lbl">Film Developer</span><span class="dl-sh-val">' + renderFieldVal(st.print.filmDev, blank) + '</span></div>'
      + '</div>'
      + '</header>';

    /* 2. Hero Row: Blank Sketch Frame + Exposure / D&B */
    var aspectKey = st.enlarger.sketchAspect || '4:5';
    var showSketch = aspectKey !== 'none';
    var aspect = ASPECT_META[aspectKey] || ASPECT_META['4:5'];

    var marginParts = [];
    if (!blank) {
      if (st.enlarger.marginTop) marginParts.push('T:' + st.enlarger.marginTop);
      if (st.enlarger.marginBottom) marginParts.push('B:' + st.enlarger.marginBottom);
      if (st.enlarger.marginLeft) marginParts.push('L:' + st.enlarger.marginLeft);
      if (st.enlarger.marginRight) marginParts.push('R:' + st.enlarger.marginRight);
    }
    var frameMetaParts = [];
    if (!blank) {
      if (st.enlarger.paperSize) frameMetaParts.push('Paper ' + st.enlarger.paperSize);
      if (st.enlarger.imageLength && st.enlarger.imageHeight) {
        frameMetaParts.push('Image ' + st.enlarger.imageLength + '\u00d7' + st.enlarger.imageHeight + ' ' + dUnit);
      } else if (st.enlarger.imageLength || st.enlarger.imageHeight) {
        frameMetaParts.push('Image ' + (st.enlarger.imageLength || '?') + '\u00d7' + (st.enlarger.imageHeight || '?') + ' ' + dUnit);
      }
      if (marginParts.length) frameMetaParts.push(marginParts.join(' ') + ' ' + dUnit);
    }

    var sketchHtml = '';
    if (showSketch) {
      sketchHtml = '<div class="dl-sh-sketch-col">'
        + '<div class="dl-sh-sec-bar"><span>Print Map &mdash; Hand Sketch</span><span class="dl-sh-sec-note">' + escapeHtml(aspect.label) + '</span></div>'
        + '<div class="dl-sh-sketch-stage">'
        + '<div class="dl-sh-sketch-box ' + aspect.cls + '">'
        + '<span class="dl-crop dl-crop-tl"></span><span class="dl-crop dl-crop-tr"></span>'
        + '<span class="dl-crop dl-crop-bl"></span><span class="dl-crop dl-crop-br"></span>'
        + '</div>'
        + '</div>'
        + '<div class="dl-sh-sketch-legend">Sketch dodge (&minus;) dashed &middot; burn (+) solid</div>'
        + '<div class="dl-sh-sketch-cap">' + (blank ? 'Paper: ______ &nbsp; Image: ______ &nbsp; Margins (T/B/L/R): ______' : escapeHtml(frameMetaParts.join(' \u00b7 ') || 'Hand-sketch dodge & burn zones in pencil')) + '</div>'
        + '</div>';
    }

    /* Base exposure summary */
    var baseLineHtml = '';
    if (blank) {
      baseLineHtml = '<div class="dl-sh-exp-summary">'
        + '<span><strong>Mode:</strong> Single / Split / Graded</span>'
        + '<span><strong>Grade(s):</strong> _________</span>'
        + '<span><strong>Base:</strong> _________</span>'
        + '<span><strong>Pre-flash:</strong> _____________</span>'
        + '</div>';
    } else {
      var modeLabel = st.paper.contrastMode === 'split' ? 'Split-Grade' : (st.paper.contrastMode === 'graded' ? 'Graded Paper' : 'Single VC');
      var expText = '';
      if (st.paper.contrastMode === 'split') {
        var sp = [];
        if (st.paper.splitSoftGrade || st.paper.splitSoftTime) {
          sp.push('G' + (st.paper.splitSoftGrade || '?') + ' ' + fmtSecVal(st.paper.splitSoftTime));
        }
        if (st.paper.splitHardGrade || st.paper.splitHardTime) {
          sp.push('G' + (st.paper.splitHardGrade || '?') + ' ' + fmtSecVal(st.paper.splitHardTime));
        }
        expText = sp.join(' + ') || '\u2014';
      } else {
        var gTxt = st.paper.filterGrade ? 'G' + st.paper.filterGrade : '\u2014';
        var bTxt = fmtSecVal(st.paper.baseTime);
        expText = gTxt + ' \u00b7 ' + bTxt;
      }
      var pfTxt = st.paper.preFlashEnabled
        ? [st.paper.preFlashTime ? fmtSecVal(st.paper.preFlashTime) : '', st.paper.preFlashStop, st.paper.preFlashNotes].filter(Boolean).join(' \u00b7 ') || 'Enabled'
        : 'None';

      baseLineHtml = '<div class="dl-sh-exp-summary">'
        + '<span><strong>Mode:</strong> ' + escapeHtml(modeLabel) + '</span>'
        + '<span><strong>Base:</strong> <span class="dl-mono">' + escapeHtml(expText) + '</span></span>'
        + '<span><strong>Pre-flash:</strong> ' + escapeHtml(pfTxt) + '</span>'
        + '</div>';
    }

    /* Dodge & Burn table */
    var stepsToRender = st.exposure.steps || [];
    var rowsHtml = '';
    if (blank) {
      for (var bi = 0; bi < 6; bi++) {
        rowsHtml += '<tr class="dl-sh-blank-row"><td>&nbsp;</td><td></td><td></td><td></td><td></td></tr>';
      }
    } else {
      var populated = [];
      for (var si = 0; si < stepsToRender.length; si++) {
        var row = stepsToRender[si];
        if (row.area || row.amount || row.technique) {
          populated.push({ idx: si, step: row });
        }
      }
      if (populated.length === 0) {
        rowsHtml = '<tr><td colspan="5" class="dl-sh-muted-cell">Straight print (no local dodge or burn recorded).</td></tr>';
      } else {
        for (var pi = 0; pi < populated.length; pi++) {
          var item = populated[pi];
          var r = item.step;
          var sym = r.action === 'Dodge' ? '-' : '+';
          var amt = r.amount || '\u2014';
          if (st.units.timing === 'stop' && r.amount) {
            var secEquiv = S.computeFStopSeconds(resolveStepBaseSecondsFor(st, r), r.action, r.amount);
            if (secEquiv) amt = r.amount + ' (' + secEquiv + ')';
          }
          if (st.paper.contrastMode === 'split' && (r.pass === 'soft' || r.pass === 'hard')) {
            amt += ' [' + (r.pass === 'soft' ? 'Soft' : 'Hard') + ']';
          }
          rowsHtml += '<tr>'
            + '<td class="dl-mono dl-sh-center">' + sym + (pi + 1) + '</td>'
            + '<td>' + escapeHtml(r.action) + '</td>'
            + '<td>' + escapeHtml(r.area || '\u2014') + '</td>'
            + '<td class="dl-mono">' + escapeHtml(amt) + '</td>'
            + '<td>' + escapeHtml(r.technique || '\u2014') + '</td>'
            + '</tr>';
        }
      }
      var spareCount = Math.max(0, 3 - populated.length);
      for (var spIdx = 0; spIdx < spareCount; spIdx++) {
        rowsHtml += '<tr class="dl-sh-blank-row"><td>&nbsp;</td><td></td><td></td><td></td><td></td></tr>';
      }
    }

    var exposureHtml = '<div class="dl-sh-exp-col">'
      + '<div class="dl-sh-sec-bar"><span>Exposure &amp; Dodge / Burn</span>'
      + '<span class="dl-sh-sec-note">' + (blank ? 'Sec / f-Stops' : (st.units.timing === 'stop' ? 'f-Stop mode' : 'Seconds mode')) + '</span></div>'
      + baseLineHtml
      + '<table class="dl-sh-table dl-sh-db-table">'
      + '<thead><tr><th style="width:7%">#</th><th style="width:14%">Action</th><th style="width:23%">Area</th><th style="width:20%">Amount</th><th style="width:36%">Technique</th></tr></thead>'
      + '<tbody>' + rowsHtml + '</tbody>'
      + '</table>'
      + '</div>';

    var heroHtml = '<section class="dl-sh-hero' + (showSketch ? '' : ' dl-sh-hero-full') + '">'
      + sketchHtml
      + exposureHtml
      + '</section>';

    /* 3. Dry Side Summary Strip */
    var enlargerStr = [st.enlarger.model, st.enlarger.headType ? '(' + st.enlarger.headType + ')' : ''].filter(Boolean).join(' ');
    var lensStr = [st.enlarger.lens, st.enlarger.fStop ? '@ ' + st.enlarger.fStop : ''].filter(Boolean).join(' ');
    var paperStr = [st.paper.name, st.paper.base, st.paper.surface].filter(Boolean).join(' \u00b7 ');
    var heightStr = fmtHeightVal(st.enlarger.height, dUnit);

    var dryHtml = '<section class="dl-sh-block">'
      + '<div class="dl-sh-sec-bar"><span>Dry Side &mdash; Enlarger, Optics &amp; Paper</span></div>'
      + '<div class="dl-sh-dry-grid">'
      + '<div><span class="dl-sh-lbl">Enlarger &amp; Head</span><span class="dl-sh-val">' + renderFieldVal(enlargerStr, blank) + '</span></div>'
      + '<div><span class="dl-sh-lbl">Lens &amp; Aperture</span><span class="dl-sh-val">' + renderFieldVal(lensStr, blank) + '</span></div>'
      + '<div><span class="dl-sh-lbl">Column Height / Scale</span><span class="dl-sh-val dl-mono">' + renderFieldVal(heightStr, blank) + '</span></div>'
      + '<div><span class="dl-sh-lbl">Negative Carrier</span><span class="dl-sh-val">' + renderFieldVal(st.enlarger.carrier, blank) + '</span></div>'
      + '<div><span class="dl-sh-lbl">Paper / Base / Surface</span><span class="dl-sh-val">' + renderFieldVal(paperStr, blank) + '</span></div>'
      + '<div><span class="dl-sh-lbl">Paper Size / Batch</span><span class="dl-sh-val">' + renderFieldVal([st.enlarger.paperSize, st.paper.batch].filter(Boolean).join(' \u00b7 '), blank) + '</span></div>'
      + '</div>'
      + '</section>';

    /* 4. Wet Side Chemistry Table */
    var baths = [
      { label: 'Developer', b: st.chemistry.dev }
    ];
    if (st.chemistry.dev2Enabled || blank) {
      baths.push({ label: 'Developer 2', b: st.chemistry.dev2 });
    }
    if (st.chemistry.stopEnabled || blank) {
      baths.push({ label: 'Stop Bath', b: st.chemistry.stop });
    }
    baths.push({ label: st.chemistry.fixerTwoBath && !blank ? 'Fixer (2-Bath)' : 'Fixer', b: st.chemistry.fixer, isFixer: true });
    if (st.chemistry.washAidEnabled || blank) {
      baths.push({ label: 'Wash Aid', b: st.chemistry.washAid });
    }
    baths.push({ label: 'Archival Wash', b: st.chemistry.wash });
    if (st.chemistry.toningEnabled || blank) {
      baths.push({ label: 'Toning', b: st.chemistry.toner });
    }

    var bathRows = '';
    for (var bi2 = 0; bi2 < baths.length; bi2++) {
      var entry = baths[bi2];
      var b = entry.b || {};
      if (blank) {
        bathRows += '<tr class="dl-sh-blank-row">'
          + '<td class="dl-sh-bath-name">' + escapeHtml(entry.label) + '</td>'
          + '<td></td><td></td><td></td><td></td><td></td><td></td></tr>';
      } else {
        var timeDisplay = b.time || '\u2014';
        if (entry.isFixer && st.chemistry.fixerTwoBath && b.time && b.time.indexOf('+') === -1) {
          timeDisplay = b.time + ' + ' + b.time;
        }
        bathRows += '<tr>'
          + '<td class="dl-sh-bath-name">' + escapeHtml(entry.label) + '</td>'
          + '<td>' + escapeHtml(b.chemical || '\u2014') + '</td>'
          + '<td class="dl-mono">' + escapeHtml(b.dilution || '\u2014') + '</td>'
          + '<td class="dl-mono">' + escapeHtml(fmtTempVal(b.temp, tUnit)) + '</td>'
          + '<td class="dl-mono">' + escapeHtml(timeDisplay) + '</td>'
          + '<td>' + escapeHtml(b.agitation || '\u2014') + '</td>'
          + '<td>' + escapeHtml(b.notes || '') + '</td>'
          + '</tr>';
      }
    }

    var wetHtml = '<section class="dl-sh-block">'
      + '<div class="dl-sh-sec-bar"><span>Wet Side &mdash; Chemistry, Wash &amp; Toning</span></div>'
      + '<table class="dl-sh-table dl-sh-chem-table">'
      + '<thead><tr><th style="width:14%">Bath</th><th style="width:22%">Chemical / Method</th><th style="width:9%">Dilution</th><th style="width:9%">Temp</th><th style="width:12%">Time</th><th style="width:15%">Agitation</th><th>Notes / Freshness</th></tr></thead>'
      + '<tbody>' + bathRows + '</tbody>'
      + '</table>'
      + '</section>';

    /* 5. Finishing, Evaluation & Handwritten Notes */
    var finHtml = '<section class="dl-sh-block dl-sh-fin">'
      + '<div class="dl-sh-sec-bar"><span>Drying, Evaluation &amp; Next-Session Adjustments</span></div>'
      + '<div class="dl-sh-notes-grid">'
      + '<div class="dl-sh-note-row"><span class="dl-sh-lbl">Drying / Flattening:</span> '
      + (blank || !st.finishing.dryingMethod ? '<span class="dl-sh-ruled-inline">&nbsp;</span>' : escapeHtml(st.finishing.dryingMethod)) + '</div>'
      + '<div class="dl-sh-note-row"><span class="dl-sh-lbl">Tonal Evaluation:</span> '
      + (blank || !st.finishing.evaluation ? '<span class="dl-sh-ruled-inline">&nbsp;</span>' : escapeHtml(st.finishing.evaluation)) + '</div>'
      + '<div class="dl-sh-note-row"><span class="dl-sh-lbl">Next-Session Tweaks:</span> '
      + (blank || !st.finishing.nextNotes ? '<span class="dl-sh-ruled-inline">&nbsp;</span>' : escapeHtml(st.finishing.nextNotes)) + '</div>'
      + '</div>'
      + '<div class="dl-sh-handwritten">'
      + '<div class="dl-sh-hw-label">Next Session / Handwritten Notes</div>'
      + '<div class="dl-sh-hw-line"></div>'
      + '<div class="dl-sh-hw-line"></div>'
      + '<div class="dl-sh-hw-line"></div>'
      + '</div>'
      + '</section>';

    var footerHtml = '<footer class="dl-sh-footer">'
      + '<span>zjwang.ca/darkroom-log</span>'
      + '<span>' + (blank ? 'Blank Archival Worksheet' : 'Printed ' + escapeHtml(S.formatToday())) + '</span>'
      + '</footer>';

    sheet.innerHTML = headerHtml + heroHtml + dryHtml + wetHtml + finHtml + footerHtml;
  }

  /* Print handlers (no 1500ms timeout race) */
  function handlePrintCurrent() {
    renderPrintSheet(state, { blank: false });
    window.print();
  }

  function restoreAfterBlankPrint() {
    if (!blankRestorePending) return;
    blankRestorePending = false;
    if (blankFocusBound && window.removeEventListener) {
      window.removeEventListener('focus', restoreAfterBlankPrint, false);
      blankFocusBound = false;
    }
    maybeRenderPreview();
  }

  function handlePrintBlank() {
    blankRestorePending = true;
    renderPrintSheet(S.createBlankWorksheetState(state.enlarger.sketchAspect), { blank: true });
    if (!blankFocusBound && window.addEventListener) {
      blankFocusBound = true;
      window.addEventListener('focus', restoreAfterBlankPrint, false);
    }
    window.print();
  }

  /* Unit toggles */
  function setTempUnit(nextUnit) {
    var prevUnit = state.units.temp;
    if (prevUnit === nextUnit) return;
    var bathKeys = ['dev', 'dev2', 'stop', 'fixer', 'washAid', 'wash', 'toner'];
    for (var i = 0; i < bathKeys.length; i++) {
      var bath = state.chemistry[bathKeys[i]];
      if (bath && bath.temp) {
        bath.temp = S.convertTemp(bath.temp, prevUnit, nextUnit);
      }
    }
    state.units.temp = nextUnit;
    var tempInputs = document.querySelectorAll('[data-temp-field]');
    for (var j = 0; j < tempInputs.length; j++) {
      var bind = tempInputs[j].getAttribute('data-bind');
      tempInputs[j].value = String(getPath(state, bind) || '');
    }
    syncVisibilityAndUnits();
    maybeRenderPreview();
    scheduleSave();
  }

  function setDimUnit(nextUnit) {
    var prevUnit = state.units.dim;
    if (prevUnit === nextUnit) return;
    var dimFields = ['imageLength', 'imageHeight', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'height'];
    for (var i = 0; i < dimFields.length; i++) {
      var k = dimFields[i];
      if (state.enlarger[k]) {
        state.enlarger[k] = S.convertDim(state.enlarger[k], prevUnit, nextUnit);
      }
      var el = document.querySelector('[data-bind="enlarger.' + k + '"]');
      if (el) el.value = String(state.enlarger[k] || '');
    }
    state.units.dim = nextUnit;
    syncVisibilityAndUnits();
    syncMarginsStatusFromState();
    maybeRenderPreview();
    scheduleSave();
  }

  function setTimingUnit(nextUnit) {
    if (state.units.timing === nextUnit) return;
    var hasAmounts = false;
    for (var i = 0; i < state.exposure.steps.length; i++) {
      if (String(state.exposure.steps[i].amount || '').trim()) {
        hasAmounts = true;
        break;
      }
    }
    state.units.timing = nextUnit;
    renderDbRows();
    syncVisibilityAndUnits();
    maybeRenderPreview();
    scheduleSave();
    if (hasAmounts) {
      showBanner('Switched timing mode to ' + (nextUnit === 'stop' ? 'f-Stops' : 'Seconds') + ' \u2014 review existing Dodge & Burn step amounts.');
    }
  }

  /* Preview & Safelight toggles */
  function setPreview(on) {
    previewOn = Boolean(on);
    var page = $('darkroom-log-app');
    var banner = $('dl-preview-banner');
    var btn = $('dl-btn-preview');
    setClass(page, 'is-preview', previewOn);
    if (banner) banner.hidden = !previewOn;
    if (btn) btn.setAttribute('aria-pressed', previewOn ? 'true' : 'false');
    if (previewOn) {
      renderPrintSheet(state, { blank: false });
      window.scrollTo(0, 0);
    }
  }

  function setSafelight(on, skipPersist) {
    safelightOn = Boolean(on);
    setClass(document.documentElement, 'dl-safelight', safelightOn);
    setClass(document.body, 'dl-safelight', safelightOn);
    if (!skipPersist) {
      S.saveSafelight(safelightOn);
    }

    var btn = $('dl-btn-safelight');
    if (btn) {
      setClass(btn, 'is-active', safelightOn);
      btn.setAttribute('aria-pressed', safelightOn ? 'true' : 'false');
      btn.textContent = safelightOn ? 'Safelight: ON' : 'Safelight';
    }

    var mob = $('dl-mobile-safelight');
    var mobText = $('dl-mobile-safelight-text');
    if (mob) {
      setClass(mob, 'is-active', safelightOn);
      mob.setAttribute('aria-pressed', safelightOn ? 'true' : 'false');
    }
    if (mobText) {
      mobText.textContent = safelightOn ? 'Safelight ON' : 'Safelight';
    }

    var prevBtn = $('dl-preview-safelight');
    if (prevBtn) {
      setClass(prevBtn, 'is-active', safelightOn);
      prevBtn.setAttribute('aria-pressed', safelightOn ? 'true' : 'false');
      prevBtn.textContent = safelightOn ? 'Safelight: ON' : 'Safelight';
    }

    var hint = $('dl-safelight-hint');
    if (hint) {
      hint.setAttribute('aria-pressed', safelightOn ? 'true' : 'false');
      hint.textContent = safelightOn
        ? 'Press "L" to turn OFF safelight'
        : 'Press "L" to turn ON safelight';
    }
  }

  /* Drawer management */
  function setDrawerOpen(open, tabName) {
    var drawer = $('dl-drawer');
    var btn = $('dl-btn-drawer');
    if (!drawer || !btn) return;
    drawer.hidden = !open;
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      renderPrintsList();
      renderKitsList();
      if (tabName) switchDrawerTab(tabName);
    }
  }

  function switchDrawerTab(name) {
    var tabs = document.querySelectorAll('[data-drawer-tab]');
    for (var i = 0; i < tabs.length; i++) {
      var active = tabs[i].getAttribute('data-drawer-tab') === name;
      setClass(tabs[i], 'is-active', active);
      tabs[i].setAttribute('aria-selected', active ? 'true' : 'false');
    }
    var panels = ['prints', 'kits', 'backup'];
    for (var j = 0; j < panels.length; j++) {
      var panel = $('dl-panel-' + panels[j]);
      if (panel) panel.hidden = panels[j] !== name;
    }
  }

  /* Save Print / Kit actions */
  function saveCurrentPrint(asCopy) {
    var copy = S.deepClone(S.normalizeState(state));
    var existingIdx = -1;
    if (!asCopy && copy.id) {
      for (var i = 0; i < savedPrints.length; i++) {
        if (savedPrints[i].id === copy.id) {
          existingIdx = i;
          break;
        }
      }
    }
    if (existingIdx >= 0) {
      savedPrints[existingIdx].updatedAt = new Date().toISOString();
      savedPrints[existingIdx].data = copy;
    } else {
      var newId = S.generateId('print');
      copy.id = newId;
      if (asCopy) copy.print.date = S.formatToday();
      state.id = newId;
      if (asCopy) state.print.date = copy.print.date;
      savedPrints.unshift({
        id: newId,
        updatedAt: new Date().toISOString(),
        data: copy
      });
    }
    var okPrints = S.savePrints(savedPrints);
    var okDraft = flushSave();
    renderArchiveCount();
    renderPrintsList();
    updateActivePrintIndicator();
    if (!okPrints || !okDraft) {
      warnStorageFailure();
      return;
    }
    showBanner(existingIdx >= 0 ? 'Updated saved print in browser archive.' : 'Saved print to browser archive.');
  }

  function createKitRecord(name) {
    var kitObj = {
      id: S.generateId('kit'),
      name: name,
      builtin: false,
      data: S.extractKit(state)
    };
    userKits.unshift(kitObj);
    var ok = S.saveKits(userKits);
    renderKitDropdown();
    renderKitsList();
    var sel = $('dl-kit-select');
    if (sel) sel.value = kitObj.id;
    if (!ok) {
      warnStorageFailure();
      return;
    }
    showBanner('Saved kit "' + name + '". Bookmark a Kit Link to keep it across devices or Safari.');
  }

  function saveCurrentAsKit(nameFromInput) {
    var name = String(nameFromInput || '').trim();
    if (name) {
      createKitRecord(name);
      return;
    }
    var fallbackName = [state.enlarger.model, state.paper.name].filter(Boolean).join(' + ') || 'My Darkroom Kit';
    openModal({
      title: 'Save Darkroom Kit',
      message: 'Stores your enlarger, lens, f-stop, paper, and chemistry line (without print title, lot #, framing, or sheet notes).',
      input: true,
      inputDefault: fallbackName,
      inputPlaceholder: 'e.g., 4x5 Fiber + Dektol',
      confirmLabel: 'Save Kit',
      onConfirm: function (val) {
        var trimmed = String(val || '').trim();
        if (!trimmed) return;
        createKitRecord(trimmed);
      }
    });
  }

  function findKitById(id) {
    var all = getAllKits();
    for (var i = 0; i < all.length; i++) {
      if (all[i].id === id) return all[i];
    }
    return null;
  }

  function clearLocationHash() {
    if (window.history && window.history.replaceState && window.location.hash) {
      try {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      } catch (e) {}
    }
  }

  function applyHashPayload(hashStr) {
    var parsed = S.parseLocationHash(hashStr);
    if (!parsed) return false;
    clearLocationHash();
    if (parsed.type === 'invalid') {
      showBanner('That shared link could not be read. Showing your current draft instead.');
      return true;
    }
    if (parsed.type === 'kit') {
      pushUndo();
      state = S.applyKit(state, parsed.data);
      if (!marginsCustom) recalculateCenteredMargins(false);
      pendingHashSave = parsed;
      syncFormFromState();
      showBanner('Loaded Darkroom Kit from bookmark link.', 'Save to Browser', function () {
        saveCurrentAsKit();
      });
      return true;
    }
    if (parsed.type === 'sheet') {
      pushUndo();
      state = S.normalizeState(parsed.data);
      state.id = '';
      pendingHashSave = parsed;
      syncFormFromState();
      showBanner('Loaded Print Sheet from bookmark link.', 'Save to Browser', function () {
        saveCurrentPrint(true);
      });
      return true;
    }
    return false;
  }

  /* Event Binding */
  function bindEvents() {
    var form = $('dl-form');
    if (form) {
      form.addEventListener('submit', function (e) { e.preventDefault(); });

      form.addEventListener('input', function (e) {
        var t = e.target;
        if (!t) return;
        var bind = t.getAttribute('data-bind');
        if (bind) {
          setPath(state, bind, t.value);
          if (bind === 'enlarger.paperSize' || bind === 'enlarger.imageLength' || bind === 'enlarger.imageHeight') {
            if (!marginsCustom) {
              recalculateCenteredMargins(true);
            } else {
              syncMarginsStatusFromState();
            }
          } else if (bind === 'enlarger.marginTop' || bind === 'enlarger.marginBottom' || bind === 'enlarger.marginLeft' || bind === 'enlarger.marginRight') {
            marginsCustom = true;
            syncMarginsStatusFromState();
          } else if (bind === 'paper.splitSoftGrade' || bind === 'paper.splitHardGrade') {
            renderDbRows();
          }
          syncChips();
          updateStepCalcBadges();
          updateOptionalGroupBadges();
          maybeRenderPreview();
          scheduleSave();
          return;
        }
        var bindDil = t.getAttribute('data-bind-dilution');
        if (bindDil) {
          setPath(state, bindDil, S.formatDilutionFromNumber(t.value));
          maybeRenderPreview();
          scheduleSave();
          return;
        }
        var bindTime = t.getAttribute('data-bind-time');
        if (bindTime) {
          var tc = t.closest('.dl-time-compound');
          var minEl = tc ? tc.querySelector('[data-time-part="min"]') : null;
          var secEl = tc ? tc.querySelector('[data-time-part="sec"]') : null;
          setPath(state, bindTime, S.formatBathTimeParts(minEl ? minEl.value : '', secEl ? secEl.value : ''));
          maybeRenderPreview();
          scheduleSave();
          return;
        }
        var bindFstop = t.getAttribute('data-bind-fstop');
        if (bindFstop) {
          setPath(state, bindFstop, S.formatFStopNumber(t.value));
          syncChips();
          maybeRenderPreview();
          scheduleSave();
          return;
        }
        if (t.hasAttribute('data-step-mag')) {
          var trMag = t.closest('tr[data-step-idx]');
          if (trMag) {
            var idxMag = parseInt(trMag.getAttribute('data-step-idx'), 10);
            var stepMag = state.exposure.steps[idxMag];
            if (stepMag) {
              var isStopMode = state.units.timing === 'stop';
              stepMag.amount = formatStepAmountFromMagnitude(stepMag.action, t.value, isStopMode);
              syncRowStopChips(trMag, parseStepAmountMagnitude(stepMag.amount, isStopMode));
              updateStepCalcBadges();
              maybeRenderPreview();
              scheduleSave();
            }
          }
          return;
        }
        var stepField = t.getAttribute('data-step-field');
        if (stepField) {
          var tr = t.closest('tr[data-step-idx]');
          if (tr) {
            var idx = parseInt(tr.getAttribute('data-step-idx'), 10);
            if (state.exposure.steps[idx]) {
              state.exposure.steps[idx][stepField] = t.value;
              updateStepCalcBadges();
              maybeRenderPreview();
              scheduleSave();
            }
          }
        }
      });

      form.addEventListener('change', function (e) {
        var t = e.target;
        if (!t) return;
        var bindBool = t.getAttribute('data-bind-bool');
        if (bindBool) {
          setPath(state, bindBool, Boolean(t.checked));
          syncVisibilityAndUnits();
          maybeRenderPreview();
          scheduleSave();
          return;
        }
        var bind = t.getAttribute('data-bind');
        if (bind && t.tagName === 'SELECT') {
          setPath(state, bind, t.value);
          syncVisibilityAndUnits();
          maybeRenderPreview();
          scheduleSave();
          return;
        }
        var stepField = t.getAttribute('data-step-field');
        if (stepField === 'action' || stepField === 'pass') {
          var tr = t.closest('tr[data-step-idx]');
          if (tr) {
            var idx = parseInt(tr.getAttribute('data-step-idx'), 10);
            var curStep = state.exposure.steps[idx];
            if (curStep) {
              curStep[stepField] = t.value;
              if (stepField === 'action' && String(curStep.amount || '').trim()) {
                var isStopAct = state.units.timing === 'stop';
                curStep.amount = formatStepAmountFromMagnitude(curStep.action, parseStepAmountMagnitude(curStep.amount, isStopAct), isStopAct);
              }
              updateStepRowInPlace(tr, idx, curStep);
              maybeRenderPreview();
              scheduleSave();
            }
          }
        }
      });
    }

    /* Modal bindings */
    var modal = $('dl-modal');
    var modalCancel = $('dl-modal-cancel');
    var modalConfirm = $('dl-modal-confirm');
    var modalInput = $('dl-modal-input');
    if (modalCancel) modalCancel.addEventListener('click', closeModal);
    if (modalConfirm) {
      modalConfirm.addEventListener('click', function () {
        var fn = modalConfirmFn;
        var val = modalInput && !modalInput.hidden ? modalInput.value : '';
        closeModal();
        if (typeof fn === 'function') fn(val);
      });
    }
    if (modal) {
      modal.addEventListener('click', function (e) {
        if (e.target === modal) closeModal();
      });
    }
    if (modalInput) {
      modalInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.keyCode === 13) {
          e.preventDefault();
          var fn = modalConfirmFn;
          var val = modalInput.value;
          closeModal();
          if (typeof fn === 'function') fn(val);
        }
      });
    }

    /* Quick-pick chips & delegated clicks */
    document.addEventListener('click', function (e) {
      var target = e.target;
      if (!target) return;

      /* Chips */
      if (target.hasAttribute('data-chip-value')) {
        var wrap = target.closest('[data-chip-target]');
        if (wrap) {
          var path = wrap.getAttribute('data-chip-target');
          var chipVal = target.getAttribute('data-chip-value');
          setPath(state, path, chipVal);
          var inputEl = document.querySelector('[data-bind="' + path + '"]');
          if (inputEl) inputEl.value = chipVal;
          var fstopEl = document.querySelector('[data-bind-fstop="' + path + '"]');
          if (fstopEl) fstopEl.value = S.parseFStopNumber(chipVal);
          if (path === 'enlarger.paperSize') {
            if (!marginsCustom) {
              recalculateCenteredMargins(true);
            } else {
              syncMarginsStatusFromState();
            }
          }
          syncChips();
          maybeRenderPreview();
          scheduleSave();
        }
        return;
      }

      /* Dodge/Burn sign toggle button */
      if (target.hasAttribute('data-step-sign')) {
        var trSign = target.closest('tr[data-step-idx]');
        if (trSign) {
          var idxSign = parseInt(trSign.getAttribute('data-step-idx'), 10);
          var stSign = state.exposure.steps[idxSign];
          if (stSign) {
            var isStopSign = state.units.timing === 'stop';
            stSign.action = stSign.action === 'Dodge' ? 'Burn' : 'Dodge';
            if (String(stSign.amount || '').trim()) {
              stSign.amount = formatStepAmountFromMagnitude(stSign.action, parseStepAmountMagnitude(stSign.amount, isStopSign), isStopSign);
            }
            updateStepRowInPlace(trSign, idxSign, stSign);
            maybeRenderPreview();
            scheduleSave();
          }
        }
        return;
      }

      /* Dodge/Burn f-stop fraction chips */
      if (target.hasAttribute('data-step-stop')) {
        var trStop = target.closest('tr[data-step-idx]');
        if (trStop) {
          var idxStop = parseInt(trStop.getAttribute('data-step-idx'), 10);
          var stStop = state.exposure.steps[idxStop];
          if (stStop) {
            var stopVal = target.getAttribute('data-step-stop');
            stStop.amount = formatStepAmountFromMagnitude(stStop.action, stopVal, true);
            var magInput = trStop.querySelector('[data-step-mag]');
            if (magInput) magInput.value = stopVal;
            syncRowStopChips(trStop, stopVal);
            updateStepCalcBadges();
            maybeRenderPreview();
            scheduleSave();
          }
        }
        return;
      }

      /* Segmented field toggles */
      if (target.hasAttribute('data-field-seg')) {
        var fPath = target.getAttribute('data-field-seg');
        var fVal = target.getAttribute('data-seg-val');
        setPath(state, fPath, fVal);
        if (fPath === 'paper.contrastMode') {
          renderDbRows();
        }
        syncVisibilityAndUnits();
        maybeRenderPreview();
        scheduleSave();
        return;
      }

      /* Global unit toggles */
      if (target.hasAttribute('data-unit-temp')) {
        setTempUnit(target.getAttribute('data-unit-temp'));
        return;
      }
      if (target.hasAttribute('data-unit-dim')) {
        setDimUnit(target.getAttribute('data-unit-dim'));
        return;
      }
      if (target.hasAttribute('data-unit-timing')) {
        setTimingUnit(target.getAttribute('data-unit-timing'));
        return;
      }

      /* Step row reorder / delete */
      if (target.hasAttribute('data-step-op')) {
        var tr = target.closest('tr[data-step-idx]');
        if (!tr) return;
        var idx = parseInt(tr.getAttribute('data-step-idx'), 10);
        var op = target.getAttribute('data-step-op');
        var steps = state.exposure.steps;
        if (op === 'up' && idx > 0) {
          var tmp = steps[idx - 1];
          steps[idx - 1] = steps[idx];
          steps[idx] = tmp;
          renderDbRows();
        } else if (op === 'down' && idx < steps.length - 1) {
          var tmp2 = steps[idx + 1];
          steps[idx + 1] = steps[idx];
          steps[idx] = tmp2;
          renderDbRows();
        } else if (op === 'del') {
          pushUndo();
          steps.splice(idx, 1);
          renderDbRows();
          showUndoBanner('Removed Dodge & Burn step.');
        }
        maybeRenderPreview();
        scheduleSave();
        return;
      }

      /* Drawer tabs */
      if (target.hasAttribute('data-drawer-tab')) {
        switchDrawerTab(target.getAttribute('data-drawer-tab'));
        return;
      }

      /* Saved print item actions */
      if (target.hasAttribute('data-print-op')) {
        var pOp = target.getAttribute('data-print-op');
        var pId = target.getAttribute('data-id');
        var foundIdx = -1;
        for (var i = 0; i < savedPrints.length; i++) {
          if (savedPrints[i].id === pId) { foundIdx = i; break; }
        }
        if (foundIdx < 0) return;
        var item = savedPrints[foundIdx];
        if (pOp === 'load') {
          pushUndo();
          state = S.normalizeState(item.data);
          state.id = item.id;
          syncFormFromState();
          flushSave();
          setDrawerOpen(false);
          showUndoBanner('Loaded "' + (state.print.title || 'Untitled Print') + '".');
        } else if (pOp === 'dup') {
          pushUndo();
          var dupData = S.deepClone(S.normalizeState(item.data));
          var dupId = S.generateId('print');
          dupData.id = dupId;
          dupData.print.title = (dupData.print.title || 'Untitled Print') + ' (Copy)';
          dupData.print.date = S.formatToday();
          state = dupData;
          savedPrints.unshift({ id: dupId, updatedAt: new Date().toISOString(), data: S.deepClone(dupData) });
          var okDup = S.savePrints(savedPrints);
          syncFormFromState();
          flushSave();
          renderArchiveCount();
          renderPrintsList();
          if (!okDup) {
            warnStorageFailure();
          } else {
            showUndoBanner('Duplicated print as a new iteration.');
          }
        } else if (pOp === 'link') {
          copyText(S.buildShareUrl('sheet', item.data), 'Copied shareable Print Sheet link to clipboard.');
        } else if (pOp === 'json') {
          downloadFile(slugify(item.data.print && item.data.print.title) + '.json', S.serializeBackup('sheet', item.data));
          showBanner('Exported print sheet JSON file.');
        } else if (pOp === 'del') {
          var pTitle = (item.data.print && item.data.print.title) || 'Untitled Print';
          openModal({
            title: 'Delete Saved Print',
            message: 'Remove "' + pTitle + '" from this browser archive?',
            confirmLabel: 'Delete',
            danger: true,
            onConfirm: function () {
              savedPrints.splice(foundIdx, 1);
              if (state.id === pId) state.id = '';
              var okDel = S.savePrints(savedPrints);
              renderArchiveCount();
              renderPrintsList();
              updateActivePrintIndicator();
              if (!okDel) warnStorageFailure();
            }
          });
        }
        return;
      }

      /* Kit item actions */
      if (target.hasAttribute('data-kit-op')) {
        var kOp = target.getAttribute('data-kit-op');
        var kId = target.getAttribute('data-id');
        var kit = findKitById(kId);
        if (!kit) return;
        if (kOp === 'apply') {
          pushUndo();
          state = S.applyKit(state, kit.data);
          if (!marginsCustom) recalculateCenteredMargins(false);
          syncFormFromState();
          flushSave();
          setDrawerOpen(false);
          showUndoBanner('Applied kit "' + kit.name + '". Print ID, framing, and timings were kept intact.');
        } else if (kOp === 'link') {
          copyText(S.buildShareUrl('kit', kit.data), 'Copied bookmarkable link for "' + kit.name + '".');
        } else if (kOp === 'del' && !kit.builtin) {
          openModal({
            title: 'Delete Darkroom Kit',
            message: 'Remove kit "' + kit.name + '" from this browser?',
            confirmLabel: 'Delete',
            danger: true,
            onConfirm: function () {
              userKits = userKits.filter(function (x) { return x.id !== kId; });
              var okKDel = S.saveKits(userKits);
              renderKitDropdown();
              renderKitsList();
              if (!okKDel) warnStorageFailure();
            }
          });
        }
      }
    });

    /* Chemistry optional columns toggle (UI-only) */
    var chemDetailsToggle = $('dl-toggle-chem-details');
    if (chemDetailsToggle) {
      chemDetailsToggle.addEventListener('change', function () {
        setClass($('dl-chem-table'), 'is-detailed', Boolean(chemDetailsToggle.checked));
      });
    }

    /* Top bar & utility buttons */
    $('dl-btn-recenter').addEventListener('click', function () {
      marginsCustom = false;
      recalculateCenteredMargins(false);
      maybeRenderPreview();
      scheduleSave();
    });

    $('dl-btn-add-db').addEventListener('click', function () {
      state.exposure.steps.push(S.makeEmptyStep());
      renderDbRows();
      scheduleSave();
      var rows = $('dl-db-rows');
      if (rows) {
        var areaInputs = rows.querySelectorAll('[data-step-field="area"]');
        if (areaInputs.length > 0) {
          try { areaInputs[areaInputs.length - 1].focus(); } catch (e) {}
        }
      }
    });

    $('dl-btn-safelight').addEventListener('click', function () {
      setSafelight(!safelightOn);
    });

    $('dl-btn-preview').addEventListener('click', function () {
      setPreview(!previewOn);
    });

    $('dl-preview-back').addEventListener('click', function () {
      setPreview(false);
    });

    $('dl-btn-print').addEventListener('click', handlePrintCurrent);
    $('dl-preview-print').addEventListener('click', handlePrintCurrent);
    $('dl-btn-print-blank').addEventListener('click', handlePrintBlank);
    $('dl-preview-print-blank').addEventListener('click', handlePrintBlank);

    $('dl-btn-drawer').addEventListener('click', function () {
      var drawer = $('dl-drawer');
      setDrawerOpen(drawer ? drawer.hidden : true);
    });

    $('dl-drawer-close').addEventListener('click', function () {
      setDrawerOpen(false);
    });

    $('dl-banner-close').addEventListener('click', hideBanner);

    $('dl-btn-apply-kit').addEventListener('click', function () {
      var sel = $('dl-kit-select');
      if (!sel || !sel.value) {
        showBanner('Select a kit from the dropdown first.');
        return;
      }
      var kit = findKitById(sel.value);
      if (!kit) return;
      pushUndo();
      state = S.applyKit(state, kit.data);
      if (!marginsCustom) recalculateCenteredMargins(false);
      syncFormFromState();
      flushSave();
      showUndoBanner('Applied kit "' + kit.name + '".');
    });

    $('dl-btn-save-kit').addEventListener('click', function () {
      saveCurrentAsKit();
    });

    $('dl-btn-create-kit').addEventListener('click', function () {
      var inp = $('dl-new-kit-name');
      saveCurrentAsKit(inp ? inp.value : '');
      if (inp) inp.value = '';
    });

    function copyCurrentKitLink() {
      copyText(S.buildShareUrl('kit', S.extractKit(state)), 'Copied bookmarkable Kit Link. Bookmark it or save it to Notes for permanent access.');
    }
    function copyCurrentSheetLink() {
      copyText(S.buildShareUrl('sheet', state), 'Copied bookmarkable full Print Sheet link to clipboard.');
    }

    $('dl-btn-copy-kit-link').addEventListener('click', copyCurrentKitLink);
    $('dl-backup-copy-kit').addEventListener('click', copyCurrentKitLink);
    $('dl-backup-copy-sheet').addEventListener('click', copyCurrentSheetLink);

    $('dl-btn-save-print').addEventListener('click', function () {
      saveCurrentPrint(false);
    });
    $('dl-btn-save-print-copy').addEventListener('click', function () {
      saveCurrentPrint(true);
    });

    $('dl-prints-search').addEventListener('input', renderPrintsList);

    function loadSampleNow() {
      pushUndo();
      state = S.createSampleState();
      marginsCustom = false;
      syncFormFromState();
      flushSave();
      showUndoBanner('Loaded sample B&W silver gelatin print ("Winter Birches, Algonquin").');
    }

    $('dl-btn-sample').addEventListener('click', function () {
      if (isDraftPopulated(state)) {
        openModal({
          title: 'Load Sample Print?',
          message: 'This will replace your current draft with the sample print. You can Undo immediately afterward.',
          confirmLabel: 'Load Sample',
          onConfirm: loadSampleNow
        });
      } else {
        loadSampleNow();
      }
    });

    $('dl-btn-clear').addEventListener('click', function () {
      openModal({
        title: 'Start New Blank Print?',
        message: 'Clear all fields on the current draft and begin a new blank print log? Saved Archive prints will remain safe.',
        confirmLabel: 'New / Clear',
        danger: true,
        onConfirm: function () {
          pushUndo();
          state = S.createEmptyState();
          marginsCustom = false;
          syncFormFromState();
          flushSave();
          showUndoBanner('Started a new blank print log.');
        }
      });
    });

    /* JSON export & import (deduplicates backup IDs) */
    $('dl-backup-export-sheet').addEventListener('click', function () {
      downloadFile(slugify(state.print.title) + '.json', S.serializeBackup('sheet', state));
      showBanner('Exported current print sheet JSON.');
    });

    $('dl-backup-export-all').addEventListener('click', function () {
      downloadFile('darkroom-log-backup-' + S.formatToday() + '.json', S.serializeBackup('backup', {
        prints: savedPrints,
        kits: userKits
      }));
      showBanner('Exported full darkroom backup (' + savedPrints.length + ' prints, ' + userKits.length + ' kits).');
    });

    $('dl-backup-import').addEventListener('change', function (e) {
      var input = e.target;
      if (!input.files || !input.files[0]) return;
      var reader = new FileReader();
      reader.onload = function () {
        var parsed = S.parseImportedJson(String(reader.result || ''));
        if (!parsed) {
          showBanner('Could not import file \u2014 not a valid Darkroom Print Log JSON backup.');
          input.value = '';
          return;
        }
        if (parsed.kind === 'backup') {
          var existingPrintIds = {};
          var i;
          for (i = 0; i < savedPrints.length; i++) existingPrintIds[savedPrints[i].id] = true;
          var addedP = 0;
          var skippedP = 0;
          for (i = 0; i < parsed.prints.length; i++) {
            var p = parsed.prints[i];
            if (p && p.data) {
              if (p.id && existingPrintIds[p.id]) {
                skippedP++;
                continue;
              }
              var pid = p.id || S.generateId('print');
              savedPrints.push({ id: pid, updatedAt: p.updatedAt || new Date().toISOString(), data: S.normalizeState(p.data) });
              existingPrintIds[pid] = true;
              addedP++;
            }
          }
          var existingKitIds = {};
          for (i = 0; i < userKits.length; i++) existingKitIds[userKits[i].id] = true;
          var addedK = 0;
          var skippedK = 0;
          for (i = 0; i < parsed.kits.length; i++) {
            var k = parsed.kits[i];
            if (k && k.data && k.name) {
              if (k.id && existingKitIds[k.id]) {
                skippedK++;
                continue;
              }
              var kid = k.id || S.generateId('kit');
              userKits.push({ id: kid, name: String(k.name), builtin: false, data: k.data });
              existingKitIds[kid] = true;
              addedK++;
            }
          }
          var okP = S.savePrints(savedPrints);
          var okK = S.saveKits(userKits);
          renderArchiveCount();
          renderPrintsList();
          renderKitDropdown();
          renderKitsList();
          if (!okP || !okK) {
            warnStorageFailure();
          } else {
            var skippedTotal = skippedP + skippedK;
            showBanner('Imported ' + addedP + ' new print(s), ' + addedK + ' new kit(s)' + (skippedTotal ? ' (skipped ' + skippedTotal + ' already present).' : '.'));
          }
        } else if (parsed.kind === 'sheet') {
          pushUndo();
          state = parsed.data;
          state.id = '';
          syncFormFromState();
          flushSave();
          setDrawerOpen(false);
          showUndoBanner('Loaded print sheet from JSON file.');
        } else if (parsed.kind === 'kit') {
          pushUndo();
          state = S.applyKit(state, parsed.data);
          if (!marginsCustom) recalculateCenteredMargins(false);
          syncFormFromState();
          flushSave();
          setDrawerOpen(false);
          showUndoBanner('Applied kit "' + parsed.name + '" from JSON file.');
        }
        input.value = '';
      };
      reader.readAsText(input.files[0]);
    });

    /* Safelight buttons & keyboard shortcuts */
    var mobSafelight = $('dl-mobile-safelight');
    if (mobSafelight) {
      mobSafelight.addEventListener('click', function () {
        setSafelight(!safelightOn);
      });
    }
    var prevSafelight = $('dl-preview-safelight');
    if (prevSafelight) {
      prevSafelight.addEventListener('click', function () {
        setSafelight(!safelightOn);
      });
    }
    var hintSafelight = $('dl-safelight-hint');
    if (hintSafelight) {
      hintSafelight.addEventListener('click', function () {
        setSafelight(!safelightOn);
      });
    }

    document.addEventListener('keydown', function (e) {
      e = e || window.event;
      var modalEl = $('dl-modal');
      if (modalEl && !modalEl.hidden) {
        if (e.key === 'Escape' || e.keyCode === 27) {
          closeModal();
          if (e.preventDefault) e.preventDefault();
        }
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var target = e.target || e.srcElement || document.activeElement;
      if (target && target.tagName) {
        var tag = target.tagName.toUpperCase();
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) {
          return;
        }
      }
      var isL = (e.key === 'l' || e.key === 'L' || e.which === 76 || e.keyCode === 76);
      if (isL) {
        setSafelight(!safelightOn);
        if (e.preventDefault) e.preventDefault();
      }
    }, false);

    if (window.addEventListener) {
      window.addEventListener('afterprint', restoreAfterBlankPrint, false);
      window.addEventListener('hashchange', function () {
        applyHashPayload(window.location.hash);
      }, false);
      window.addEventListener('pagehide', function () {
        if (saveTimer) flushSave();
      }, false);
    }
    if (document.addEventListener) {
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'hidden' && saveTimer) {
          flushSave();
        }
      }, false);
    }
  }

  function init() {
    savedPrints = S.loadPrints();
    userKits = S.loadKits();
    renderKitDropdown();
    renderArchiveCount();

    var draft = S.loadDraft();
    state = draft || S.createEmptyState();

    var loadedFromHash = applyHashPayload(window.location.hash);
    if (!loadedFromHash) {
      syncFormFromState();
    }

    if (S.loadSafelight()) {
      setSafelight(true, true);
    }

    var status = $('dl-save-status');
    if (status) {
      if (loadedFromHash && pendingHashSave) {
        status.textContent = 'Loaded from link';
      } else if (!S.storageAvailable()) {
        status.textContent = 'Storage unavailable';
      } else if (draft) {
        status.textContent = 'Draft restored';
      } else {
        status.textContent = 'Ready';
      }
    }

    bindEvents();
  }

  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    init();
  } else if (document.addEventListener) {
    document.addEventListener('DOMContentLoaded', init, false);
  }
})();
