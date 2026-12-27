/* Darkroom Print Worksheet — Configurator UI & Live Single-Page Worksheet Renderer
 * Pure ES5 vanilla JS (zero dependencies). Requires DarkroomLogStorage.
 */
(function () {
  'use strict';

  var S = window.DarkroomLogStorage;
  if (!S) return;

  var state = S.createEmptyState();
  var userKits = [];
  var saveTimer = null;
  var saveFreshTimer = null;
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

  function fmtTempVal(val, tUnit) {
    var s = String(val || '').trim();
    if (!s) return '';
    return /(?:\u00b0|\b[CF]\b)/i.test(s) ? s : s + tUnit;
  }

  function hasAnyPrefill(st) {
    if (!st) return false;
    var f = st.film || {};
    var e = st.enlarger || {};
    var p = st.paper || {};
    var c = st.chemistry || {};
    var fin = st.finishing || {};
    if (f.stock || f.format || f.developer) return true;
    if (e.model || e.headType || e.lens || e.fStop || e.paperSize || e.notes) return true;
    if (p.name || p.base || p.surface) return true;
    if (fin.dryingMethod) return true;
    for (var i = 0; i < S.BATH_KEYS.length; i++) {
      var b = c[S.BATH_KEYS[i]];
      if (b && (b.chemical || b.dilution || b.temp || b.time || b.notes)) return true;
    }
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

  /* Undo helper */
  function pushUndo() {
    undoState = S.deepClone(S.normalizeState(state));
  }

  function showUndoBanner(message) {
    showBanner(message, 'Undo', function () {
      if (!undoState) return;
      state = S.normalizeState(undoState);
      undoState = null;
      syncFormFromState();
      flushSave('quiet');
      showBanner('Previous worksheet setup restored.');
    });
  }

  /* In-page confirm / prompt modal */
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

  /* Page-level passive auto-save status (distinct from #dl-banner explicit actions) */
  function setSaveStatus(mode) {
    var el = $('dl-save-status');
    if (!el) return;
    if (saveFreshTimer) {
      clearTimeout(saveFreshTimer);
      saveFreshTimer = null;
    }
    setClass(el, 'is-saving', false);
    setClass(el, 'is-fresh', false);
    setClass(el, 'is-saved', false);
    setClass(el, 'is-warn', false);

    if (mode === 'hidden') {
      el.hidden = true;
      el.textContent = '';
      el.removeAttribute('title');
      return;
    }
    el.hidden = false;
    if (mode === 'saving') {
      setClass(el, 'is-saving', true);
      el.textContent = 'Saving\u2026';
      el.removeAttribute('title');
      return;
    }
    if (mode === 'saved') {
      setClass(el, 'is-fresh', true);
      el.textContent = 'Auto-saved locally';
      el.setAttribute('title', 'Changes auto-save in this browser. Bookmark a Workflow Link to keep setups across devices or Safari.');
      saveFreshTimer = setTimeout(function () {
        saveFreshTimer = null;
        setClass(el, 'is-fresh', false);
        setClass(el, 'is-saved', true);
      }, 2000);
      return;
    }
    if (mode === 'quiet') {
      setClass(el, 'is-saved', true);
      el.textContent = 'Auto-saved locally';
      el.setAttribute('title', 'Changes auto-save in this browser. Bookmark a Workflow Link to keep setups across devices or Safari.');
      return;
    }
    if (mode === 'warn') {
      setClass(el, 'is-warn', true);
      el.textContent = 'Auto-save unavailable';
      el.setAttribute('title', 'Browser storage is blocked or full. Use Copy Link to keep your setup.');
    }
  }

  /* Local draft persistence */
  function warnStorageFailure() {
    setSaveStatus('warn');
    showBanner('Browser storage is full or blocked. Use Copy Link to save your setup.');
  }

  function flushSave(modeOverride) {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    var ok = S.saveDraft(state);
    if (!ok) {
      setSaveStatus('warn');
    } else if (modeOverride) {
      setSaveStatus(modeOverride);
    }
    return ok;
  }

  function scheduleSave() {
    setSaveStatus('saving');
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      saveTimer = null;
      var ok = S.saveDraft(state);
      setSaveStatus(ok ? 'saved' : 'warn');
    }, 250);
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
        showBanner('Clipboard blocked \u2014 copy the workflow link below:', null, null, text);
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

  /* Form visibility, units, chips & optional badges */
  function updateOptionalGroupBadges() {
    var g = document.querySelector('details.dl-optional[data-opt-group="session"]');
    if (!g) return;
    var count = 0;
    if (String(state.film.stock || '').trim()) count++;
    if (String(state.film.format || '').trim()) count++;
    if (String(state.film.developer || '').trim()) count++;
    if (String(state.finishing.dryingMethod || '').trim()) count++;
    var badge = g.querySelector('.dl-opt-count');
    if (badge) {
      badge.textContent = count > 0 ? '(' + count + ' filled)' : '';
      badge.hidden = count === 0;
    }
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

  function syncVisibilityAndUnits() {
    var dev2Row = $('dl-row-dev2');
    if (dev2Row) dev2Row.hidden = !state.chemistry.dev2Enabled;

    var stopRow = $('dl-row-stop');
    if (stopRow) stopRow.hidden = !state.chemistry.stopEnabled;

    var washAidRow = $('dl-row-washaid');
    if (washAidRow) washAidRow.hidden = !state.chemistry.washAidEnabled;

    var tonerRow = $('dl-row-toner');
    if (tonerRow) tonerRow.hidden = !state.chemistry.toningEnabled;

    var fixerTag = $('dl-fixer-tag');
    if (fixerTag) fixerTag.hidden = !state.chemistry.fixerTwoBath;

    var fixerX2 = $('dl-fixer-x2');
    if (fixerX2) fixerX2.hidden = !state.chemistry.fixerTwoBath;

    var tempLabels = document.querySelectorAll('.dl-temp-unit');
    for (var t = 0; t < tempLabels.length; t++) {
      tempLabels[t].textContent = state.units.temp === 'F' ? '\u00b0F' : '\u00b0C';
    }
    var tempPlaceholder = state.units.temp === 'F' ? '68' : '20';
    var tempInputs = document.querySelectorAll('[data-temp-field]');
    for (var tp = 0; tp < tempInputs.length; tp++) {
      tempInputs[tp].placeholder = tempPlaceholder;
    }

    var paperChipGroups = document.querySelectorAll('[data-paper-chips]');
    for (var pg = 0; pg < paperChipGroups.length; pg++) {
      paperChipGroups[pg].hidden = paperChipGroups[pg].getAttribute('data-paper-chips') !== state.units.dim;
    }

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

    var fieldSegs = document.querySelectorAll('[data-field-seg]');
    for (var m = 0; m < fieldSegs.length; m++) {
      var path = fieldSegs[m].getAttribute('data-field-seg');
      var segVal = fieldSegs[m].getAttribute('data-seg-val');
      var isAct = String(getPath(state, path) === undefined || getPath(state, path) === null ? '' : getPath(state, path)) === segVal;
      setClass(fieldSegs[m], 'is-active', isAct);
      fieldSegs[m].setAttribute('aria-pressed', isAct ? 'true' : 'false');
    }

    syncChips();
    updateOptionalGroupBadges();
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
    syncVisibilityAndUnits();
    renderWorksheet(state, { blank: false });
  }

  /* Kit dropdown management */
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

  function findKitById(id) {
    var all = getAllKits();
    for (var i = 0; i < all.length; i++) {
      if (all[i].id === id) return all[i];
    }
    return null;
  }

  function updateDeleteKitVisibility() {
    var sel = $('dl-kit-select');
    var delBtn = $('dl-btn-delete-kit');
    if (!sel || !delBtn) return;
    var kit = sel.value ? findKitById(sel.value) : null;
    delBtn.hidden = !(kit && !kit.builtin);
  }

  function renderKitDropdown() {
    var sel = $('dl-kit-select');
    if (!sel) return;
    var prev = sel.value;
    var html = '<option value="">Load a workflow&hellip;</option>';
    if (userKits.length > 0) {
      html += '<optgroup label="Saved in Browser">';
      for (var j = 0; j < userKits.length; j++) {
        html += '<option value="' + escapeHtml(userKits[j].id) + '">' + escapeHtml(userKits[j].name) + '</option>';
      }
      html += '</optgroup>';
    }
    html += '<optgroup label="Starter Workflows">';
    for (var i = 0; i < S.BUILTIN_KITS.length; i++) {
      html += '<option value="' + escapeHtml(S.BUILTIN_KITS[i].id) + '">' + escapeHtml(S.BUILTIN_KITS[i].name) + '</option>';
    }
    html += '</optgroup>';
    sel.innerHTML = html;
    if (prev && findKitById(prev)) {
      sel.value = prev;
    } else {
      sel.value = '';
    }
    updateDeleteKitVisibility();
  }

  function getEnabledBaths(st) {
    var c = st.chemistry || {};
    var baths = [
      { label: 'Developer', b: c.dev }
    ];
    if (c.dev2Enabled) {
      baths.push({ label: 'Developer 2', b: c.dev2 });
    }
    if (c.stopEnabled) {
      baths.push({ label: 'Stop Bath', b: c.stop });
    }
    baths.push({ label: c.fixerTwoBath ? 'Fixer (2-Bath)' : 'Fixer', b: c.fixer, isFixer: true });
    if (c.washAidEnabled) {
      baths.push({ label: 'Wash Aid', b: c.washAid });
    }
    if (c.toningEnabled) {
      baths.push({ label: 'Toning', b: c.toner });
    }
    baths.push({ label: 'Archival Wash', b: c.wash, isWash: true });
    return baths;
  }

  function hasWetSidePrefill(st) {
    var baths = getEnabledBaths(st);
    for (var i = 0; i < baths.length; i++) {
      var b = baths[i].b;
      if (!b) continue;
      if (String(b.chemical || '').trim()
        || String(b.dilution || '').trim()
        || String(b.temp || '').trim()
        || String(b.time || '').trim()
        || String(b.notes || '').trim()) {
        return true;
      }
    }
    return false;
  }

  /* Engineering Log Book Worksheet Renderer (grouped sections, aligned headers, open blank boxes) */
  function engCell(label, value, extraClass) {
    var v = String(value || '').trim();
    return '<div class="dl-eng-cell' + (extraClass ? ' ' + extraClass : '') + '">'
      + '<span class="dl-eng-lbl">' + label + '</span>'
      + (v ? '<div class="dl-eng-val">' + escapeHtml(v) + '</div>' : '')
      + '</div>';
  }

  function renderWorksheet(sheetState, opts) {
    var sheet = $('dl-print-sheet');
    if (!sheet) return;
    var blank = Boolean(opts && opts.blank);
    var st = sheetState || state;
    var tUnit = st.units.temp === 'F' ? '\u00b0F' : '\u00b0C';
    var aspectKey = st.sheet.sketchAspect || '4:5';
    var showSketch = aspectKey !== 'none';
    var aspect = ASPECT_META[aspectKey] || ASPECT_META['4:5'];

    /* 01 · Print & Negative (aligned 2fr 1fr 1fr 1fr / 2fr 1fr 2fr grid) */
    var filmStock = blank ? '' : st.film.stock;
    var filmFormat = blank ? '' : st.film.format;
    var filmDev = blank ? '' : st.film.developer;

    var sec1Html = '<section class="dl-eng-sec dl-eng-sec1">'
      + '<div class="dl-eng-secbar"><span>01 &middot; Print &amp; Negative</span></div>'
      + '<div class="dl-eng-row dl-eng-s1-row1">'
      + engCell('Project / Print Title', '')
      + engCell('Date', '')
      + engCell('Neg ID / Ref.', '')
      + engCell('Status / Edition', '')
      + '</div>'
      + '<div class="dl-eng-row dl-eng-s1-row2">'
      + engCell('Film Stock', filmStock)
      + engCell('Format', filmFormat)
      + engCell('Film Developer / Notes', filmDev)
      + '</div>'
      + '</section>';

    /* 02 · Dry Side (unified 4-column grid) */
    var enlargerStr = blank ? '' : [st.enlarger.model, st.enlarger.headType ? '(' + st.enlarger.headType + ')' : ''].filter(Boolean).join(' ');
    var lensStr = blank ? '' : [st.enlarger.lens, st.enlarger.fStop].filter(Boolean).join(' \u00b7 ');
    var paperSize = blank ? '' : st.enlarger.paperSize;
    var paperStr = blank ? '' : [st.paper.name, st.paper.base, st.paper.surface].filter(Boolean).join(' \u00b7 ');
    var dryNotes = blank ? '' : st.enlarger.notes;

    var expRowHtml = st.sheet.splitGrade
      ? '<div class="dl-eng-row dl-eng-s2-row dl-eng-s2-exp">'
        + engCell('Soft (Grade / Time)', '')
        + engCell('Hard (Grade / Time)', '')
        + engCell('Test Strip', '')
        + engCell('Dry-Down', '')
        + '</div>'
      : '<div class="dl-eng-row dl-eng-s2-row dl-eng-s2-exp">'
        + engCell('Grade', '')
        + engCell('Base Time', '')
        + engCell('Test Strip', '')
        + engCell('Dry-Down', '')
        + '</div>';

    var preFlashHtml = st.sheet.preFlashRow
      ? '<div class="dl-eng-row dl-eng-s2-preflash">' + engCell('Pre-Flash (Time / Aperture / Filter / Diffuser)', '', 'dl-eng-span-4') + '</div>'
      : '';

    var hiddenMapFramingHtml = !showSketch
      ? '<div class="dl-eng-row dl-eng-s2-row">'
        + engCell('Image Size', '', 'dl-eng-span-2')
        + engCell('Margins (Top / Bottom / Left / Right)', '', 'dl-eng-span-2')
        + '</div>'
      : '';

    var sec2Html = '<section class="dl-eng-sec dl-eng-sec2">'
      + '<div class="dl-eng-secbar"><span>02 &middot; Dry Side</span></div>'
      + '<div class="dl-eng-row dl-eng-s2-row">'
      + engCell('Enlarger &amp; Head', enlargerStr)
      + engCell('Lens / Aperture', lensStr, 'dl-eng-mono')
      + engCell('Column Height / Scale', '')
      + engCell('Paper Size', paperSize, 'dl-eng-mono')
      + '</div>'
      + '<div class="dl-eng-row dl-eng-s2-row">'
      + engCell('Paper / Base / Surface', paperStr, 'dl-eng-span-2')
      + engCell('Notes', dryNotes, 'dl-eng-span-2')
      + '</div>'
      + expRowHtml
      + preFlashHtml
      + hiddenMapFramingHtml
      + '</section>';

    /* 03 · Print Map & Dodge / Burn (shared header row; spelled-out Margins pinned under Print Map) */
    var dbHeaderColsHtml = '<div class="dl-eng-db-header">'
      + '<span>&plusmn;</span>'
      + '<span>Area</span>'
      + '<span>Grade</span>'
      + '<span>Amount</span>'
      + '<span>Dodging / Burning / Notes</span>'
      + '</div>';

    var sec3Html = '';
    if (showSketch) {
      sec3Html = '<section class="dl-eng-hero">'
        + '<div class="dl-eng-hero-head">'
        + '<div class="dl-eng-map-head"><span>03 &middot; Print Map</span><span class="dl-eng-colhead-note">' + escapeHtml(aspect.label) + '</span></div>'
        + dbHeaderColsHtml
        + '</div>'
        + '<div class="dl-eng-hero-body">'
        + '<div class="dl-eng-map-col">'
        + '<div class="dl-eng-map-stage">'
        + '<div class="dl-sh-sketch-box ' + aspect.cls + '">'
        + '<span class="dl-crop dl-crop-tl"></span><span class="dl-crop dl-crop-tr"></span>'
        + '<span class="dl-crop dl-crop-bl"></span><span class="dl-crop dl-crop-br"></span>'
        + '</div>'
        + '</div>'
        + '<div class="dl-eng-map-legend">&minus; Dodge dashed &middot; + Burn solid</div>'
        + '<div class="dl-eng-map-framing">'
        + engCell('Image Size', '')
        + engCell('Margins (Top / Bottom / Left / Right)', '')
        + '</div>'
        + '</div>'
        + '<div class="dl-eng-db-canvas"></div>'
        + '</div>'
        + '</section>';
    } else {
      sec3Html = '<section class="dl-eng-hero dl-eng-hero-full">'
        + '<div class="dl-eng-secbar"><span>03 &middot; Dodging &amp; Burning</span></div>'
        + '<div class="dl-eng-hero-head-full">' + dbHeaderColsHtml + '</div>'
        + '<div class="dl-eng-db-canvas is-tall"></div>'
        + '</section>';
    }

    /* 04 · Wet Side (dedicated section header bar above column headers) */
    var wetBodyHtml = '';
    if (blank || !hasWetSidePrefill(st)) {
      wetBodyHtml = '<div class="dl-eng-wet-header">'
        + '<span>Bath</span>'
        + '<span>Chemical / Method</span>'
        + '<span>Dilution</span>'
        + '<span>Temp</span>'
        + '<span>Time</span>'
        + '<span>Agitation / Notes</span>'
        + '</div>'
        + '<div class="dl-eng-wet-canvas"></div>';
    } else {
      var baths = getEnabledBaths(st);
      var bathRows = '';
      for (var bi = 0; bi < baths.length; bi++) {
        var entry = baths[bi];
        var b = entry.b || {};
        var timeDisplay = String(b.time || '').trim();
        if (entry.isFixer && st.chemistry.fixerTwoBath && timeDisplay && timeDisplay.indexOf('+') === -1) {
          timeDisplay = timeDisplay + ' + ' + timeDisplay;
        }
        var tempDisplay = fmtTempVal(b.temp, tUnit);
        var dilCell = entry.isWash
          ? '<td class="dl-eng-center">&mdash;</td>'
          : '<td class="dl-mono">' + escapeHtml(String(b.dilution || '').trim()) + '</td>';

        bathRows += '<tr class="dl-eng-bath-row">'
          + '<td class="dl-eng-bath-name">' + escapeHtml(entry.label) + '</td>'
          + '<td>' + escapeHtml(String(b.chemical || '').trim()) + '</td>'
          + dilCell
          + '<td class="dl-mono">' + escapeHtml(tempDisplay) + '</td>'
          + '<td class="dl-mono">' + escapeHtml(timeDisplay) + '</td>'
          + '<td>' + escapeHtml(String(b.notes || '').trim()) + '</td>'
          + '</tr>';
      }
      wetBodyHtml = '<table class="dl-eng-table">'
        + '<thead><tr>'
        + '<th style="width:15%">Bath</th>'
        + '<th style="width:24%">Chemical / Method</th>'
        + '<th style="width:9%">Dilution</th>'
        + '<th style="width:8%">Temp</th>'
        + '<th style="width:11%">Time</th>'
        + '<th style="width:33%">Agitation / Notes</th>'
        + '</tr></thead>'
        + '<tbody>' + bathRows + '</tbody>'
        + '</table>';
    }

    var sec4Html = '<section class="dl-eng-wet">'
      + '<div class="dl-eng-secbar"><span>04 &middot; Wet Side</span></div>'
      + wetBodyHtml
      + '</section>';

    /* 05 · Drying, Evaluation & Next-Session Notes (dedicated stacked section) */
    var dryingVal = blank ? '' : String(st.finishing.dryingMethod || '').trim();
    var sec5Html = '<section class="dl-eng-notes">'
      + '<div class="dl-eng-secbar"><span>05 &middot; Drying, Evaluation &amp; Next-Session Notes</span></div>'
      + '<div class="dl-eng-row dl-eng-drying-row">' + engCell('Drying / Flattening', dryingVal) + '</div>'
      + '<div class="dl-eng-eval-box">'
      + '<span class="dl-eng-lbl">Evaluation &amp; Next-Session Notes</span>'
      + '</div>'
      + '</section>';

    var footerHtml = '<footer class="dl-eng-footer">'
      + '<span>zjwang.ca/darkroom-log</span>'
      + '<span>' + (blank ? 'Blank Darkroom Worksheet' : 'Darkroom Print Worksheet') + '</span>'
      + '</footer>';

    sheet.innerHTML = '<div class="dl-eng-frame">'
      + sec1Html
      + sec2Html
      + sec3Html
      + sec4Html
      + sec5Html
      + '</div>'
      + footerHtml;
  }

  /* Print handlers */
  function scrollToPreview() {
    var preview = document.querySelector('.dl-preview-section') || $('dl-print-sheet');
    if (preview && typeof preview.scrollIntoView === 'function') {
      try {
        preview.scrollIntoView({ block: 'start' });
      } catch (e) {
        preview.scrollIntoView(true);
      }
    }
  }

  function handlePrintCurrent() {
    renderWorksheet(state, { blank: false });
    scrollToPreview();
    window.print();
  }

  function restoreAfterBlankPrint() {
    if (!blankRestorePending) return;
    blankRestorePending = false;
    if (blankFocusBound && window.removeEventListener) {
      window.removeEventListener('focus', restoreAfterBlankPrint, false);
      blankFocusBound = false;
    }
    renderWorksheet(state, { blank: false });
  }

  function handlePrintBlank() {
    blankRestorePending = true;
    renderWorksheet(S.createBlankWorksheetState(state), { blank: true });
    scrollToPreview();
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
    for (var i = 0; i < S.BATH_KEYS.length; i++) {
      var bath = state.chemistry[S.BATH_KEYS[i]];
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
    renderWorksheet(state, { blank: false });
    scheduleSave();
  }

  function setDimUnit(nextUnit) {
    if (state.units.dim === nextUnit) return;
    state.units.dim = nextUnit;
    syncVisibilityAndUnits();
    renderWorksheet(state, { blank: false });
    scheduleSave();
  }

  /* Kit save / delete / share */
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
    var sel = $('dl-kit-select');
    if (sel) {
      sel.value = kitObj.id;
      updateDeleteKitVisibility();
    }
    if (!ok) {
      warnStorageFailure();
      return;
    }
    showBanner('Saved workflow "' + name + '". Bookmark a Workflow Link to keep it across devices or Safari.');
  }

  function saveCurrentAsKit() {
    var fallbackName = [state.enlarger.model, state.paper.name].filter(Boolean).join(' + ') || 'My Darkroom Workflow';
    openModal({
      title: 'Save Darkroom Workflow',
      message: 'Saves your enlarger, lens, f-stop, paper, chemistry lineup, and session pre-fills in this browser.',
      input: true,
      inputDefault: fallbackName,
      inputPlaceholder: 'e.g., 4x5 Fiber + Dektol',
      confirmLabel: 'Save Workflow',
      onConfirm: function (val) {
        var trimmed = String(val || '').trim();
        if (!trimmed) return;
        createKitRecord(trimmed);
      }
    });
  }

  function deleteSelectedKit() {
    var sel = $('dl-kit-select');
    if (!sel || !sel.value) return;
    var kit = findKitById(sel.value);
    if (!kit || kit.builtin) return;
    openModal({
      title: 'Delete Darkroom Workflow',
      message: 'Remove workflow "' + kit.name + '" from this browser?',
      confirmLabel: 'Delete',
      danger: true,
      onConfirm: function () {
        userKits = userKits.filter(function (x) { return x.id !== kit.id; });
        var ok = S.saveKits(userKits);
        renderKitDropdown();
        if (!ok) {
          warnStorageFailure();
        } else {
          showBanner('Deleted workflow "' + kit.name + '".');
        }
      }
    });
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
      showBanner('That shared workflow link could not be read. Showing your current setup instead.');
      return true;
    }
    if (parsed.type === 'kit') {
      pushUndo();
      state = S.applyKit(state, parsed.data);
      syncFormFromState();
      showBanner('Loaded Darkroom Workflow from bookmark link.', 'Save Workflow to Browser', function () {
        saveCurrentAsKit();
      });
      return true;
    }
    if (parsed.type === 'sheet') {
      pushUndo();
      state = S.normalizeState(parsed.data);
      syncFormFromState();
      showBanner('Loaded setup pre-fills from legacy sheet link.', 'Save Workflow to Browser', function () {
        saveCurrentAsKit();
      });
      return true;
    }
    return false;
  }

  /* Event bindings */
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
          syncChips();
          updateOptionalGroupBadges();
          renderWorksheet(state, { blank: false });
          scheduleSave();
          return;
        }
        var bindDil = t.getAttribute('data-bind-dilution');
        if (bindDil) {
          setPath(state, bindDil, S.formatDilutionFromNumber(t.value));
          renderWorksheet(state, { blank: false });
          scheduleSave();
          return;
        }
        var bindTime = t.getAttribute('data-bind-time');
        if (bindTime) {
          var tc = t.closest('.dl-time-compound');
          var minEl = tc ? tc.querySelector('[data-time-part="min"]') : null;
          var secEl = tc ? tc.querySelector('[data-time-part="sec"]') : null;
          setPath(state, bindTime, S.formatBathTimeParts(minEl ? minEl.value : '', secEl ? secEl.value : ''));
          renderWorksheet(state, { blank: false });
          scheduleSave();
          return;
        }
        var bindFstop = t.getAttribute('data-bind-fstop');
        if (bindFstop) {
          setPath(state, bindFstop, S.formatFStopNumber(t.value));
          syncChips();
          renderWorksheet(state, { blank: false });
          scheduleSave();
        }
      });

      form.addEventListener('change', function (e) {
        var t = e.target;
        if (!t) return;
        var bindBool = t.getAttribute('data-bind-bool');
        if (bindBool) {
          setPath(state, bindBool, Boolean(t.checked));
          syncVisibilityAndUnits();
          renderWorksheet(state, { blank: false });
          scheduleSave();
          return;
        }
        var bind = t.getAttribute('data-bind');
        if (bind && t.tagName === 'SELECT') {
          setPath(state, bind, t.value);
          syncVisibilityAndUnits();
          renderWorksheet(state, { blank: false });
          scheduleSave();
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

    /* Delegated clicks for chips, segmented toggles & unit buttons */
    document.addEventListener('click', function (e) {
      var target = e.target;
      if (!target) return;

      /* Quick-pick chips (clicking an active chip clears it back to blank) */
      if (target.hasAttribute('data-chip-value')) {
        var wrap = target.closest('[data-chip-target]');
        if (wrap) {
          var path = wrap.getAttribute('data-chip-target');
          var chipVal = target.getAttribute('data-chip-value');
          var curVal = String(getPath(state, path) || '').trim();
          var nextVal = curVal === chipVal ? '' : chipVal;
          setPath(state, path, nextVal);
          var inputEl = document.querySelector('[data-bind="' + path + '"]');
          if (inputEl) inputEl.value = nextVal;
          var fstopEl = document.querySelector('[data-bind-fstop="' + path + '"]');
          if (fstopEl) fstopEl.value = S.parseFStopNumber(nextVal);
          syncChips();
          renderWorksheet(state, { blank: false });
          scheduleSave();
        }
        return;
      }

      /* Segmented field toggles (supports toggle-off via data-seg-toggle="1") */
      if (target.hasAttribute('data-field-seg')) {
        var fPath = target.getAttribute('data-field-seg');
        var fVal = target.getAttribute('data-seg-val');
        if (target.getAttribute('data-seg-toggle') === '1' && String(getPath(state, fPath) || '') === fVal) {
          fVal = '';
        }
        setPath(state, fPath, fVal);
        syncVisibilityAndUnits();
        renderWorksheet(state, { blank: false });
        scheduleSave();
        return;
      }

      /* Unit toggles */
      if (target.hasAttribute('data-unit-temp')) {
        setTempUnit(target.getAttribute('data-unit-temp'));
        return;
      }
      if (target.hasAttribute('data-unit-dim')) {
        setDimUnit(target.getAttribute('data-unit-dim'));
      }
    });

    /* Workflow dropdown (auto-loads on select with Undo) & toolbar buttons */
    $('dl-kit-select').addEventListener('change', function () {
      updateDeleteKitVisibility();
      var sel = $('dl-kit-select');
      if (!sel || !sel.value) return;
      var kit = findKitById(sel.value);
      if (!kit) return;
      pushUndo();
      state = S.applyKit(state, kit.data);
      syncFormFromState();
      flushSave('quiet');
      showUndoBanner('Loaded workflow "' + kit.name + '".');
    });
    $('dl-btn-save-kit').addEventListener('click', saveCurrentAsKit);
    $('dl-btn-delete-kit').addEventListener('click', deleteSelectedKit);
    $('dl-btn-copy-kit-link').addEventListener('click', function () {
      copyText(S.buildShareUrl('kit', S.extractKit(state)), 'Copied bookmarkable Workflow Link. Bookmark it to keep your setup permanently.');
    });

    /* Print buttons */
    $('dl-btn-print').addEventListener('click', handlePrintCurrent);
    $('dl-preview-print').addEventListener('click', handlePrintCurrent);
    $('dl-btn-print-blank').addEventListener('click', handlePrintBlank);

    /* Banner close */
    $('dl-banner-close').addEventListener('click', hideBanner);

    /* Clear pre-fills */
    function clearPrefillsNow() {
      pushUndo();
      state = S.createEmptyState();
      syncFormFromState();
      flushSave('hidden');
      showUndoBanner('Cleared all pre-fills.');
    }

    $('dl-btn-clear').addEventListener('click', function () {
      if (hasAnyPrefill(state)) {
        openModal({
          title: 'Clear Pre-Fills?',
          message: 'Remove all pre-filled setup values from this worksheet? Saved Workflows remain safe, and you can Undo immediately afterward.',
          confirmLabel: 'Clear Pre-Fills',
          danger: true,
          onConfirm: clearPrefillsNow
        });
      } else {
        clearPrefillsNow();
      }
    });

    /* Escape closes modal */
    document.addEventListener('keydown', function (e) {
      e = e || window.event;
      var modalEl = $('dl-modal');
      if (modalEl && !modalEl.hidden && (e.key === 'Escape' || e.keyCode === 27)) {
        closeModal();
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
    userKits = S.loadKits();
    renderKitDropdown();

    var draft = S.loadDraft();
    state = draft || S.createDefaultState();

    var loadedFromHash = applyHashPayload(window.location.hash);
    if (!loadedFromHash) {
      syncFormFromState();
    }

    if (!S.storageAvailable()) {
      setSaveStatus('warn');
    } else if (!loadedFromHash && draft) {
      setSaveStatus('quiet');
    } else {
      setSaveStatus('hidden');
    }

    bindEvents();
  }

  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    init();
  } else if (document.addEventListener) {
    document.addEventListener('DOMContentLoaded', init, false);
  }
})();
