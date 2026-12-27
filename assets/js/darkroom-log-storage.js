/* Darkroom Print Worksheet — Storage, Kit Presets, URL-Hash Codec & Formatting Helpers
 * Pure ES5 vanilla JS (zero dependencies, compatible with Hugo minify & legacy browsers).
 */
(function (root) {
  'use strict';

  var SCHEMA_VERSION = 2;
  var KEYS = {
    draft: 'zjwang_darkroom_v1_draft',
    kits: 'zjwang_darkroom_v1_kits'
  };

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function formatToday() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function generateId(prefix) {
    return (prefix || 'id') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function isPlainObject(val) {
    return val !== null && typeof val === 'object' && Object.prototype.toString.call(val) === '[object Object]';
  }

  function makeEmptyBath() {
    return {
      chemical: '',
      dilution: '',
      temp: '',
      time: '',
      notes: ''
    };
  }

  function mergeBathLegacyNotes(srcBath) {
    if (!isPlainObject(srcBath)) return '';
    var ag = srcBath.agitation !== undefined && srcBath.agitation !== null ? String(srcBath.agitation).trim() : '';
    var nt = srcBath.notes !== undefined && srcBath.notes !== null ? String(srcBath.notes).trim() : '';
    if (ag && nt) {
      if (nt.toLowerCase().indexOf(ag.toLowerCase()) !== -1) return nt;
      return ag + ' \u00b7 ' + nt;
    }
    return nt || ag || '';
  }

  function mergeDryLegacyNotes(enlargerSrc, paperSrc) {
    var candidates = [
      isPlainObject(enlargerSrc) ? enlargerSrc.notes : '',
      isPlainObject(enlargerSrc) ? enlargerSrc.carrier : '',
      isPlainObject(paperSrc) ? paperSrc.batch : ''
    ];
    var parts = [];
    for (var i = 0; i < candidates.length; i++) {
      var s = candidates[i] !== undefined && candidates[i] !== null ? String(candidates[i]).trim() : '';
      if (!s) continue;
      var dup = false;
      for (var j = 0; j < parts.length; j++) {
        if (parts[j].toLowerCase().indexOf(s.toLowerCase()) !== -1) {
          dup = true;
          break;
        }
      }
      if (!dup) parts.push(s);
    }
    return parts.join(' \u00b7 ');
  }

  var BATH_KEYS = ['dev', 'dev2', 'stop', 'fixer', 'washAid', 'toner', 'wash'];

  function createEmptyState() {
    return {
      v: SCHEMA_VERSION,
      units: {
        temp: 'C',
        dim: 'in'
      },
      sheet: {
        sketchAspect: '4:5',
        splitGrade: false,
        preFlashRow: false
      },
      film: {
        stock: '',
        format: '',
        developer: ''
      },
      enlarger: {
        model: '',
        headType: '',
        lens: '',
        fStop: '',
        paperSize: '',
        notes: ''
      },
      paper: {
        name: '',
        base: '',
        surface: ''
      },
      chemistry: {
        dev2Enabled: false,
        stopEnabled: true,
        fixerTwoBath: false,
        washAidEnabled: false,
        toningEnabled: false,
        dev: makeEmptyBath(),
        dev2: makeEmptyBath(),
        stop: makeEmptyBath(),
        fixer: makeEmptyBath(),
        washAid: makeEmptyBath(),
        toner: makeEmptyBath(),
        wash: makeEmptyBath()
      },
      finishing: {
        dryingMethod: ''
      }
    };
  }

  function createDefaultState() {
    var s = createEmptyState();
    s.enlarger.fStop = 'f/8';
    s.paper.base = 'RC';
    s.sheet.splitGrade = false;
    s.sheet.preFlashRow = false;
    return s;
  }

  function createBlankWorksheetState(currentState) {
    var s = createEmptyState();
    if (isPlainObject(currentState)) {
      if (isPlainObject(currentState.sheet)) {
        var validAspects = { '4:5': 1, '5:4': 1, '2:3': 1, '3:2': 1, '5:7': 1, '7:5': 1, '1:1': 1, 'none': 1 };
        if (validAspects[currentState.sheet.sketchAspect]) {
          s.sheet.sketchAspect = currentState.sheet.sketchAspect;
        }
        if (Object.prototype.hasOwnProperty.call(currentState.sheet, 'splitGrade')) {
          s.sheet.splitGrade = Boolean(currentState.sheet.splitGrade);
        } else if (currentState.sheet.contrastMode === 'split') {
          s.sheet.splitGrade = true;
        }
        s.sheet.preFlashRow = Boolean(currentState.sheet.preFlashRow);
      }
    }
    s.chemistry.dev2Enabled = false;
    s.chemistry.stopEnabled = true;
    s.chemistry.fixerTwoBath = false;
    s.chemistry.washAidEnabled = true;
    s.chemistry.toningEnabled = true;
    return s;
  }

  var BUILTIN_KITS = [
    {
      id: 'builtin-ilford-fb-dektol',
      name: 'Ilford MG FB + Dektol 1+2',
      builtin: true,
      data: {
        v: SCHEMA_VERSION,
        kind: 'kit',
        units: { temp: 'C', dim: 'in' },
        sheet: { splitGrade: false, preFlashRow: false },
        enlarger: {
          model: '',
          headType: 'Diffuser',
          lens: '',
          fStop: 'f/11',
          paperSize: '8\u00d710"',
          notes: ''
        },
        paper: {
          name: 'Ilford MG FB Classic',
          base: 'FB',
          surface: 'Glossy'
        },
        chemistry: {
          dev2Enabled: false,
          stopEnabled: true,
          fixerTwoBath: true,
          washAidEnabled: true,
          toningEnabled: true,
          dev: { chemical: 'Kodak Dektol', dilution: '1+2', temp: '20', time: '2:00', notes: 'Continuous' },
          dev2: makeEmptyBath(),
          stop: { chemical: 'Ilford Ilfostop', dilution: '1+19', temp: '20', time: '0:30', notes: 'Continuous' },
          fixer: { chemical: 'Ilford Rapid Fixer', dilution: '1+4', temp: '20', time: '2:00 + 2:00', notes: '10s / 30s' },
          washAid: { chemical: 'Heico Perma Wash', dilution: '1+40', temp: '20', time: '2:00', notes: 'Continuous' },
          toner: { chemical: 'Kodak KRST Selenium', dilution: '1+19', temp: '20', time: '3:00', notes: 'Continuous' },
          wash: { chemical: 'Archival slot washer', dilution: '', temp: '20', time: '45:00', notes: 'Flowing' }
        },
        finishing: {
          dryingMethod: 'Fiberglass screens, air dry'
        }
      }
    },
    {
      id: 'builtin-ilford-rc-mg',
      name: 'Ilford MG RC + Multigrade Dev 1+9',
      builtin: true,
      data: {
        v: SCHEMA_VERSION,
        kind: 'kit',
        units: { temp: 'C', dim: 'in' },
        sheet: { splitGrade: false, preFlashRow: false },
        enlarger: {
          model: '',
          headType: 'Diffuser',
          lens: '',
          fStop: 'f/8',
          paperSize: '8\u00d710"',
          notes: ''
        },
        paper: {
          name: 'Ilford MG RC Deluxe',
          base: 'RC',
          surface: 'Pearl / Semi-Matte'
        },
        chemistry: {
          dev2Enabled: false,
          stopEnabled: true,
          fixerTwoBath: false,
          washAidEnabled: false,
          toningEnabled: false,
          dev: { chemical: 'Ilford Multigrade Developer', dilution: '1+9', temp: '20', time: '1:00', notes: 'Continuous' },
          dev2: makeEmptyBath(),
          stop: { chemical: 'Ilford Ilfostop', dilution: '1+19', temp: '20', time: '0:15', notes: 'Continuous' },
          fixer: { chemical: 'Ilford Rapid Fixer', dilution: '1+4', temp: '20', time: '1:00', notes: 'Continuous' },
          washAid: makeEmptyBath(),
          toner: makeEmptyBath(),
          wash: { chemical: 'Running water tray', dilution: '', temp: '20', time: '4:00', notes: 'Flowing' }
        },
        finishing: {
          dryingMethod: 'RC drying rack'
        }
      }
    }
  ];

  function mergeStrings(target, src) {
    if (!isPlainObject(src)) return;
    var k;
    for (k in target) {
      if (Object.prototype.hasOwnProperty.call(target, k) && Object.prototype.hasOwnProperty.call(src, k)) {
        if (typeof target[k] === 'string' && src[k] !== undefined && src[k] !== null) {
          target[k] = String(src[k]);
        } else if (typeof target[k] === 'boolean') {
          target[k] = Boolean(src[k]);
        } else if (typeof target[k] === 'number') {
          var n = Number(src[k]);
          if (isFinite(n)) target[k] = n;
        } else if (isPlainObject(target[k]) && isPlainObject(src[k])) {
          mergeStrings(target[k], src[k]);
        }
      }
    }
  }

  function normalizeState(raw) {
    var base = createEmptyState();
    if (!isPlainObject(raw)) return base;

    if (isPlainObject(raw.units)) {
      base.units.temp = raw.units.temp === 'F' ? 'F' : 'C';
      base.units.dim = raw.units.dim === 'cm' ? 'cm' : 'in';
    }

    if (isPlainObject(raw.sheet)) {
      mergeStrings(base.sheet, raw.sheet);
    }
    /* Legacy v1/v2 fallbacks into sheet options */
    if (!isPlainObject(raw.sheet) || !Object.prototype.hasOwnProperty.call(raw.sheet, 'sketchAspect')) {
      if (isPlainObject(raw.enlarger) && raw.enlarger.sketchAspect) {
        base.sheet.sketchAspect = String(raw.enlarger.sketchAspect);
      }
    }
    if (!isPlainObject(raw.sheet) || !Object.prototype.hasOwnProperty.call(raw.sheet, 'splitGrade')) {
      if (isPlainObject(raw.sheet) && raw.sheet.contrastMode === 'split') {
        base.sheet.splitGrade = true;
      } else if (isPlainObject(raw.paper) && raw.paper.contrastMode === 'split') {
        base.sheet.splitGrade = true;
      }
    }
    if (!isPlainObject(raw.sheet) || !Object.prototype.hasOwnProperty.call(raw.sheet, 'preFlashRow')) {
      if (isPlainObject(raw.paper) && Object.prototype.hasOwnProperty.call(raw.paper, 'preFlashEnabled')) {
        base.sheet.preFlashRow = Boolean(raw.paper.preFlashEnabled);
      }
    }

    var validAspects = { '4:5': 1, '5:4': 1, '2:3': 1, '3:2': 1, '5:7': 1, '7:5': 1, '1:1': 1, 'none': 1 };
    if (!validAspects[base.sheet.sketchAspect]) base.sheet.sketchAspect = '4:5';
    base.sheet.splitGrade = Boolean(base.sheet.splitGrade);
    base.sheet.preFlashRow = Boolean(base.sheet.preFlashRow);

    mergeStrings(base.film, raw.film);
    /* Legacy v1 fallbacks from print.film* */
    if (isPlainObject(raw.print)) {
      if (!base.film.stock && raw.print.filmStock) base.film.stock = String(raw.print.filmStock);
      if (!base.film.format && raw.print.filmFormat) base.film.format = String(raw.print.filmFormat);
      if (!base.film.developer && raw.print.filmDev) base.film.developer = String(raw.print.filmDev);
    }

    mergeStrings(base.enlarger, raw.enlarger);
    mergeStrings(base.paper, raw.paper);
    base.enlarger.notes = mergeDryLegacyNotes(raw.enlarger, raw.paper);
    if (base.paper.base !== 'RC' && base.paper.base !== 'FB') base.paper.base = '';

    if (isPlainObject(raw.chemistry)) {
      mergeStrings(base.chemistry, raw.chemistry);
      for (var bi = 0; bi < BATH_KEYS.length; bi++) {
        var bKey = BATH_KEYS[bi];
        if (isPlainObject(raw.chemistry[bKey])) {
          base.chemistry[bKey].notes = mergeBathLegacyNotes(raw.chemistry[bKey]);
        }
      }
      if (!Object.prototype.hasOwnProperty.call(raw.chemistry, 'stopEnabled')) {
        var stBath = base.chemistry.stop;
        base.chemistry.stopEnabled = Boolean(
          stBath && (stBath.chemical || stBath.dilution || stBath.temp || stBath.time || stBath.notes)
        );
      }
    }

    mergeStrings(base.finishing, raw.finishing);
    return base;
  }

  function extractKit(state) {
    var s = normalizeState(state);
    return {
      v: SCHEMA_VERSION,
      kind: 'kit',
      units: deepClone(s.units),
      sheet: {
        splitGrade: s.sheet.splitGrade,
        preFlashRow: s.sheet.preFlashRow
      },
      film: deepClone(s.film),
      enlarger: deepClone(s.enlarger),
      paper: deepClone(s.paper),
      chemistry: deepClone(s.chemistry),
      finishing: {
        dryingMethod: s.finishing.dryingMethod
      }
    };
  }

  function applyKit(currentState, kitData) {
    var next = normalizeState(currentState);
    if (!isPlainObject(kitData)) return next;

    if (isPlainObject(kitData.units)) {
      next.units.temp = kitData.units.temp === 'F' ? 'F' : 'C';
      next.units.dim = kitData.units.dim === 'cm' ? 'cm' : 'in';
    }

    /* Sheet layout options: preserve sketchAspect unless explicitly provided in kitData */
    var validAspects = { '4:5': 1, '5:4': 1, '2:3': 1, '3:2': 1, '5:7': 1, '7:5': 1, '1:1': 1, 'none': 1 };
    if (isPlainObject(kitData.sheet)) {
      if (kitData.sheet.sketchAspect && validAspects[kitData.sheet.sketchAspect]) {
        next.sheet.sketchAspect = kitData.sheet.sketchAspect;
      }
      if (Object.prototype.hasOwnProperty.call(kitData.sheet, 'splitGrade')) {
        next.sheet.splitGrade = Boolean(kitData.sheet.splitGrade);
      } else if (Object.prototype.hasOwnProperty.call(kitData.sheet, 'contrastMode')) {
        next.sheet.splitGrade = kitData.sheet.contrastMode === 'split';
      }
      if (Object.prototype.hasOwnProperty.call(kitData.sheet, 'preFlashRow')) {
        next.sheet.preFlashRow = Boolean(kitData.sheet.preFlashRow);
      }
    } else if (isPlainObject(kitData.paper) && Object.prototype.hasOwnProperty.call(kitData.paper, 'contrastMode')) {
      /* Legacy v1 kit compatibility */
      next.sheet.splitGrade = kitData.paper.contrastMode === 'split';
    }

    if (isPlainObject(kitData.film)) {
      var fk = ['stock', 'format', 'developer'];
      for (var fi0 = 0; fi0 < fk.length; fi0++) {
        var fkey = fk[fi0];
        if (kitData.film[fkey] !== undefined && kitData.film[fkey] !== null) {
          next.film[fkey] = String(kitData.film[fkey]);
        }
      }
    }

    if (isPlainObject(kitData.enlarger)) {
      var ek = ['model', 'headType', 'lens', 'fStop', 'paperSize'];
      for (var i = 0; i < ek.length; i++) {
        var key = ek[i];
        if (kitData.enlarger[key] !== undefined && kitData.enlarger[key] !== null) {
          next.enlarger[key] = String(kitData.enlarger[key]);
        }
      }
    }

    var mergedDryNotes = mergeDryLegacyNotes(kitData.enlarger, kitData.paper);
    if (mergedDryNotes || (isPlainObject(kitData.enlarger) && Object.prototype.hasOwnProperty.call(kitData.enlarger, 'notes'))) {
      next.enlarger.notes = mergedDryNotes;
    }

    if (isPlainObject(kitData.paper)) {
      var pk = ['name', 'base', 'surface'];
      for (var j = 0; j < pk.length; j++) {
        var pkey = pk[j];
        if (kitData.paper[pkey] !== undefined && kitData.paper[pkey] !== null) {
          next.paper[pkey] = String(kitData.paper[pkey]);
        }
      }
      if (next.paper.base !== 'RC' && next.paper.base !== 'FB') next.paper.base = '';
    }

    if (isPlainObject(kitData.chemistry)) {
      var flags = ['dev2Enabled', 'stopEnabled', 'fixerTwoBath', 'washAidEnabled', 'toningEnabled'];
      for (var fi = 0; fi < flags.length; fi++) {
        var fl = flags[fi];
        if (Object.prototype.hasOwnProperty.call(kitData.chemistry, fl)) {
          next.chemistry[fl] = Boolean(kitData.chemistry[fl]);
        }
      }
      if (!Object.prototype.hasOwnProperty.call(kitData.chemistry, 'stopEnabled') && isPlainObject(kitData.chemistry.stop)) {
        var ksb = kitData.chemistry.stop;
        if (ksb.chemical || ksb.dilution || ksb.temp || ksb.time || ksb.agitation || ksb.notes) {
          next.chemistry.stopEnabled = true;
        }
      }
      var fields = ['chemical', 'dilution', 'temp', 'time'];
      for (var bi2 = 0; bi2 < BATH_KEYS.length; bi2++) {
        var bKey = BATH_KEYS[bi2];
        var srcB = kitData.chemistry[bKey];
        if (isPlainObject(srcB)) {
          for (var bf = 0; bf < fields.length; bf++) {
            var fKey = fields[bf];
            if (srcB[fKey] !== undefined && srcB[fKey] !== null) {
              next.chemistry[bKey][fKey] = String(srcB[fKey]);
            }
          }
          var mergedNotes = mergeBathLegacyNotes(srcB);
          if (mergedNotes || Object.prototype.hasOwnProperty.call(srcB, 'notes')) {
            next.chemistry[bKey].notes = mergedNotes;
          }
        }
      }
    }

    if (isPlainObject(kitData.finishing) && kitData.finishing.dryingMethod !== undefined && kitData.finishing.dryingMethod !== null) {
      next.finishing.dryingMethod = String(kitData.finishing.dryingMethod);
    }

    return next;
  }

  /* Compact JSON pruning so URL hashes remain compact while preserving explicit false booleans */
  function pruneEmpty(val) {
    if (val === '' || val === null || val === undefined) {
      return undefined;
    }
    if (Array.isArray(val)) {
      var arr = [];
      for (var i = 0; i < val.length; i++) {
        var item = pruneEmpty(val[i]);
        if (item !== undefined) arr.push(item);
      }
      return arr.length > 0 ? arr : undefined;
    }
    if (isPlainObject(val)) {
      var out = {};
      var hasKey = false;
      for (var k in val) {
        if (Object.prototype.hasOwnProperty.call(val, k)) {
          var pv = pruneEmpty(val[k]);
          if (pv !== undefined) {
            out[k] = pv;
            hasKey = true;
          }
        }
      }
      return hasKey ? out : undefined;
    }
    return val;
  }

  /* UTF-8 safe Base64URL encoding/decoding */
  function utf8ToBytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(str);
    }
    var bin = unescape(encodeURIComponent(str));
    var out = new Array(bin.length);
    for (var i = 0; i < bin.length; i++) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  }

  function bytesToUtf8(bytes) {
    if (typeof TextDecoder !== 'undefined') {
      return new TextDecoder().decode(bytes);
    }
    var bin = '';
    for (var i = 0; i < bytes.length; i++) {
      bin += String.fromCharCode(bytes[i]);
    }
    return decodeURIComponent(escape(bin));
  }

  function encodePayload(obj) {
    var pruned = pruneEmpty(obj) || {};
    var json = JSON.stringify(pruned);
    var bytes = utf8ToBytes(json);
    var bin = '';
    for (var i = 0; i < bytes.length; i++) {
      bin += String.fromCharCode(bytes[i]);
    }
    var b64;
    if (typeof btoa === 'function') {
      b64 = btoa(bin);
    } else if (typeof Buffer !== 'undefined') {
      b64 = Buffer.from(bytes).toString('base64');
    } else {
      throw new Error('Base64 unavailable');
    }
    return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function decodePayload(str) {
    if (!str || typeof str !== 'string') return null;
    try {
      var b64 = str.replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4 !== 0) b64 += '=';
      var bin;
      if (typeof atob === 'function') {
        bin = atob(b64);
      } else if (typeof Buffer !== 'undefined') {
        bin = Buffer.from(b64, 'base64').toString('binary');
      } else {
        return null;
      }
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) {
        bytes[i] = bin.charCodeAt(i);
      }
      var json = bytesToUtf8(bytes);
      var parsed = JSON.parse(json);
      return isPlainObject(parsed) ? parsed : null;
    } catch (err) {
      return null;
    }
  }

  function buildShareUrl(type, payload, baseHref) {
    var href = baseHref || (typeof window !== 'undefined' ? window.location.href : '');
    var base = href.split('#')[0];
    var key = type === 'kit' ? 'kit' : 'sheet';
    return base + '#' + key + '=' + encodePayload(payload);
  }

  function parseLocationHash(hashStr) {
    var h = (hashStr || '').replace(/^#/, '');
    if (!h) return null;
    if (h.indexOf('kit=') === 0) {
      var kitPayload = decodePayload(h.slice(4));
      return kitPayload ? { type: 'kit', data: kitPayload } : { type: 'invalid', data: null };
    }
    if (h.indexOf('sheet=') === 0) {
      var sheetPayload = decodePayload(h.slice(6));
      return sheetPayload ? { type: 'sheet', data: sheetPayload } : { type: 'invalid', data: null };
    }
    return null;
  }

  /* Safe localStorage wrappers */
  function storageAvailable() {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return false;
      var k = '__dl_probe__';
      window.localStorage.setItem(k, '1');
      window.localStorage.removeItem(k);
      return true;
    } catch (err) {
      return false;
    }
  }

  function readJson(key, fallback) {
    try {
      if (!storageAvailable()) return fallback;
      var raw = window.localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (err) {
      return fallback;
    }
  }

  function writeJson(key, val) {
    try {
      if (!storageAvailable()) return false;
      window.localStorage.setItem(key, JSON.stringify(val));
      return true;
    } catch (err) {
      return false;
    }
  }

  function loadDraft() {
    var raw = readJson(KEYS.draft, null);
    return raw ? normalizeState(raw) : null;
  }

  function saveDraft(state) {
    return writeJson(KEYS.draft, normalizeState(state));
  }

  function loadKits() {
    var list = readJson(KEYS.kits, []);
    if (!Array.isArray(list)) return [];
    return list.filter(function (item) { return isPlainObject(item) && isPlainObject(item.data) && item.name; });
  }

  function saveKits(list) {
    return writeJson(KEYS.kits, list);
  }

  /* Formatting & conversion helpers */
  function parseDilutionNumber(str) {
    if (str === null || str === undefined) return '';
    var s = String(str).trim();
    if (!s) return '';
    if (/^stock$/i.test(s) || s === '0') return '0';
    var m = s.match(/^1\s*[+:]\s*(\d+(?:[.,]\d+)?)$/);
    if (m) return m[1].replace(',', '.');
    if (/^\d+(?:[.,]\d+)?$/.test(s)) return s.replace(',', '.');
    return '';
  }

  function formatDilutionFromNumber(val) {
    if (val === null || val === undefined) return '';
    var s = String(val).trim().replace(/,/g, '.');
    if (!s) return '';
    if (s === '0') return 'Stock';
    if (/^\d+(?:\.\d+)?$/.test(s)) return '1+' + s;
    return s;
  }

  function parseBathTimeParts(str) {
    if (str === null || str === undefined) return { min: '', sec: '' };
    var s = String(str).trim();
    if (!s) return { min: '', sec: '' };
    if (s.indexOf('+') !== -1) s = s.split('+')[0].trim();
    var mc = s.match(/^(\d+)\s*:\s*(\d{1,2})$/);
    if (mc) {
      return { min: mc[1], sec: pad2(parseInt(mc[2], 10)) };
    }
    var mm = s.match(/^(\d+(?:\.\d+)?)\s*m(?:in)?$/i);
    if (mm) return { min: mm[1], sec: '' };
    var ms = s.match(/^(\d+)\s*s(?:ec)?$/i);
    if (ms) return { min: '', sec: ms[1] };
    if (/^\d+$/.test(s)) return { min: s, sec: '' };
    return { min: '', sec: '' };
  }

  function formatBathTimeParts(minStr, secStr) {
    var m = String(minStr === null || minStr === undefined ? '' : minStr).replace(/[^\d]/g, '');
    var s = String(secStr === null || secStr === undefined ? '' : secStr).replace(/[^\d]/g, '');
    if (!m && !s) return '';
    var mNum = m ? parseInt(m, 10) : 0;
    var sNum = s ? parseInt(s, 10) : 0;
    if (sNum >= 60) {
      mNum += Math.floor(sNum / 60);
      sNum = sNum % 60;
    }
    return mNum + ':' + pad2(sNum);
  }

  function parseFStopNumber(str) {
    if (str === null || str === undefined) return '';
    var s = String(str).trim().replace(/^f\s*\/\s*/i, '').replace(/,/g, '.');
    if (!s) return '';
    return /^\d+(?:\.\d+)?$/.test(s) ? s : '';
  }

  function formatFStopNumber(val) {
    if (val === null || val === undefined) return '';
    var s = String(val).trim().replace(/^f\s*\/\s*/i, '').replace(/,/g, '.');
    if (!s) return '';
    return /^\d+(?:\.\d+)?$/.test(s) ? 'f/' + s : s;
  }

  function convertTemp(val, fromUnit, toUnit) {
    if (fromUnit === toUnit) return val === null || val === undefined ? '' : String(val);
    var s = String(val === null || val === undefined ? '' : val).trim();
    if (!s) return '';
    var norm = s.replace(/,/g, '.');
    if (!/^[+-]?\d+(?:\.\d+)?$/.test(norm)) return s;
    var n = parseFloat(norm);
    var out = fromUnit === 'C' && toUnit === 'F' ? (n * 9 / 5) + 32 : (n - 32) * 5 / 9;
    var rounded = Math.round(out * 10) / 10;
    return rounded % 1 === 0 ? String(Math.round(rounded)) : String(rounded);
  }

  var api = {
    SCHEMA_VERSION: SCHEMA_VERSION,
    KEYS: KEYS,
    BATH_KEYS: BATH_KEYS,
    BUILTIN_KITS: BUILTIN_KITS,
    formatToday: formatToday,
    generateId: generateId,
    deepClone: deepClone,
    createEmptyState: createEmptyState,
    createDefaultState: createDefaultState,
    createBlankWorksheetState: createBlankWorksheetState,
    normalizeState: normalizeState,
    extractKit: extractKit,
    applyKit: applyKit,
    encodePayload: encodePayload,
    decodePayload: decodePayload,
    buildShareUrl: buildShareUrl,
    parseLocationHash: parseLocationHash,
    storageAvailable: storageAvailable,
    loadDraft: loadDraft,
    saveDraft: saveDraft,
    loadKits: loadKits,
    saveKits: saveKits,
    convertTemp: convertTemp,
    parseDilutionNumber: parseDilutionNumber,
    formatDilutionFromNumber: formatDilutionFromNumber,
    parseBathTimeParts: parseBathTimeParts,
    formatBathTimeParts: formatBathTimeParts,
    parseFStopNumber: parseFStopNumber,
    formatFStopNumber: formatFStopNumber
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.DarkroomLogStorage = api;
  }
})(typeof window !== 'undefined' ? window : null);
