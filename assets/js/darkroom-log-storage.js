/* Darkroom Print Log — Storage, Kit Presets, URL-Hash Codec & Darkroom Math
 * Pure ES5 vanilla JS (zero dependencies, compatible with Hugo minify & legacy browsers).
 */
(function (root) {
  'use strict';

  var SCHEMA_VERSION = 1;
  var KEYS = {
    draft: 'zjwang_darkroom_v1_draft',
    prints: 'zjwang_darkroom_v1_prints',
    kits: 'zjwang_darkroom_v1_kits',
    safelight: 'zjwang_darkroom_v1_safelight'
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
      agitation: '',
      notes: ''
    };
  }

  function makeEmptyStep() {
    return {
      action: 'Burn',
      area: '',
      amount: '',
      pass: 'base',
      technique: ''
    };
  }

  function createEmptyState() {
    return {
      v: SCHEMA_VERSION,
      id: '',
      units: {
        temp: 'C',
        dim: 'in',
        timing: 'sec'
      },
      print: {
        title: '',
        date: formatToday(),
        edition: '',
        status: 'Work Print',
        negativeId: '',
        filmStock: '',
        filmFormat: '',
        filmDev: ''
      },
      enlarger: {
        model: '',
        headType: 'Diffuser',
        lens: '',
        fStop: 'f/11',
        height: '',
        carrier: '',
        paperSize: '8\u00d710"',
        imageLength: '',
        imageHeight: '',
        marginTop: '',
        marginBottom: '',
        marginLeft: '',
        marginRight: '',
        sketchAspect: '4:5'
      },
      paper: {
        name: '',
        base: 'FB',
        surface: '',
        batch: '',
        contrastMode: 'single',
        filterGrade: '2.5',
        baseTime: '',
        splitSoftGrade: '00',
        splitSoftTime: '',
        splitHardGrade: '4.5',
        splitHardTime: '',
        preFlashEnabled: false,
        preFlashTime: '',
        preFlashStop: '',
        preFlashNotes: ''
      },
      exposure: {
        steps: []
      },
      chemistry: {
        dev2Enabled: false,
        stopEnabled: false,
        fixerTwoBath: false,
        washAidEnabled: false,
        toningEnabled: false,
        dev: makeEmptyBath(),
        dev2: makeEmptyBath(),
        stop: makeEmptyBath(),
        fixer: makeEmptyBath(),
        washAid: makeEmptyBath(),
        wash: makeEmptyBath(),
        toner: makeEmptyBath()
      },
      finishing: {
        dryingMethod: '',
        evaluation: '',
        nextNotes: ''
      }
    };
  }

  function createBlankWorksheetState(aspectOverride) {
    var s = createEmptyState();
    s.print.date = '';
    s.print.status = '';
    s.enlarger.headType = '';
    s.enlarger.fStop = '';
    s.enlarger.paperSize = '';
    s.enlarger.sketchAspect = aspectOverride || '4:5';
    s.paper.base = '';
    s.paper.filterGrade = '';
    s.paper.splitSoftGrade = '';
    s.paper.splitHardGrade = '';
    s.chemistry.stopEnabled = true;
    s.chemistry.washAidEnabled = true;
    s.chemistry.toningEnabled = true;
    s.exposure.steps = [
      makeEmptyStep(),
      makeEmptyStep(),
      makeEmptyStep(),
      makeEmptyStep(),
      makeEmptyStep(),
      makeEmptyStep()
    ];
    return s;
  }

  function createSampleState() {
    return {
      v: SCHEMA_VERSION,
      id: '',
      units: {
        temp: 'C',
        dim: 'in',
        timing: 'stop'
      },
      print: {
        title: 'Winter Birches, Algonquin',
        date: formatToday(),
        edition: 'AP 1/5',
        status: 'Final Print',
        negativeId: 'B03-R12-F04',
        filmStock: 'Ilford HP5 Plus 400',
        filmFormat: '4x5',
        filmDev: 'Pyrocat-HD 1:1:100, 11 min @ 20\u00b0C, gentle rotary'
      },
      enlarger: {
        model: 'Beseler 45MXT',
        headType: 'Diffuser',
        lens: 'Rodenstock Rodagon 150mm f/5.6',
        fStop: 'f/11',
        height: '18.5',
        carrier: 'AN Glass (filed rebate)',
        paperSize: '8\u00d710"',
        imageLength: '7',
        imageHeight: '9',
        marginTop: '0.5',
        marginBottom: '0.5',
        marginLeft: '0.5',
        marginRight: '0.5',
        sketchAspect: '4:5'
      },
      paper: {
        name: 'Ilford MG FB Classic',
        base: 'FB',
        surface: 'Glossy',
        batch: 'Lot #2419 (fresh)',
        contrastMode: 'split',
        filterGrade: '2.5',
        baseTime: '',
        splitSoftGrade: '00',
        splitSoftTime: '12.0',
        splitHardGrade: '4.5',
        splitHardTime: '6.5',
        preFlashEnabled: true,
        preFlashTime: '1.2',
        preFlashStop: 'f/16',
        preFlashNotes: 'G00, opal diffuser under lens'
      },
      exposure: {
        steps: [
          { action: 'Dodge', area: 'Foreground birch trunk', amount: '-1/3', pass: 'soft', technique: 'Wire wand feathered 1" above easel during soft G00 pass.' },
          { action: 'Burn', area: 'Upper snow & birch crowns', amount: '+1/2', pass: 'soft', technique: 'G00 filter; cardboard feathered continuously 2" above easel.' },
          { action: 'Burn', area: 'All four edges (top heavier)', amount: '+1/4', pass: 'base', technique: 'Edge burn with corner/edge mask at base filtration.' }
        ]
      },
      chemistry: {
        dev2Enabled: false,
        stopEnabled: true,
        fixerTwoBath: true,
        washAidEnabled: true,
        toningEnabled: true,
        dev: {
          chemical: 'Kodak Dektol',
          dilution: '1+2',
          temp: '20',
          time: '2:00',
          agitation: 'Continuous',
          notes: 'Fresh 1L tray'
        },
        dev2: makeEmptyBath(),
        stop: {
          chemical: 'Kodak Indicator Stop Bath',
          dilution: '1+19',
          temp: '20',
          time: '0:30',
          agitation: 'Continuous',
          notes: 'Tray'
        },
        fixer: {
          chemical: 'Ilford Rapid Fixer',
          dilution: '1+4',
          temp: '20',
          time: '2:00 + 2:00',
          agitation: '10s / 30s',
          notes: 'Bath 1: 8 sheets used'
        },
        washAid: {
          chemical: 'Heico Perma Wash',
          dilution: '1+40',
          temp: '20',
          time: '2:00',
          agitation: 'Continuous',
          notes: 'After 1 min water rinse'
        },
        wash: {
          chemical: 'Archival slot washer',
          dilution: '',
          temp: '20',
          time: '45:00',
          agitation: 'Flowing',
          notes: 'Cleared HT-2 hypo test'
        },
        toner: {
          chemical: 'Kodak KRST Selenium',
          dilution: '1+19',
          temp: '20',
          time: '3:30',
          agitation: 'Continuous',
          notes: 'Slight neutral-cool shadow snap'
        }
      },
      finishing: {
        dryingMethod: 'Fiberglass screens, air dry; flatten in dry-mount press 85\u00b0C / 60s',
        evaluation: 'Delicate highlight texture held cleanly in sunlit snow. Rich D-max in wet bark after selenium; midtones open and luminous.',
        nextNotes: 'On 11\u00d714" enlargement, test slight +1/6 stop hard burn on lower right creek bank.'
      }
    };
  }

  var BUILTIN_KITS = [
    {
      id: 'builtin-ilford-fb-dektol',
      name: 'Starter: Ilford MG FB + Dektol 1+2',
      builtin: true,
      data: {
        units: { temp: 'C', dim: 'in', timing: 'sec' },
        enlarger: {
          model: '',
          headType: 'Diffuser',
          lens: '',
          fStop: 'f/11',
          carrier: '',
          paperSize: '8\u00d710"'
        },
        paper: {
          name: 'Ilford MG FB Classic',
          base: 'FB',
          surface: 'Glossy',
          batch: '',
          contrastMode: 'single'
        },
        chemistry: {
          dev2Enabled: false,
          stopEnabled: true,
          fixerTwoBath: true,
          washAidEnabled: true,
          toningEnabled: true,
          dev: { chemical: 'Kodak Dektol', dilution: '1+2', temp: '20', time: '2:00', agitation: 'Continuous', notes: '' },
          dev2: makeEmptyBath(),
          stop: { chemical: 'Ilford Ilfostop', dilution: '1+19', temp: '20', time: '0:30', agitation: 'Continuous', notes: '' },
          fixer: { chemical: 'Ilford Rapid Fixer', dilution: '1+4', temp: '20', time: '2:00 + 2:00', agitation: '10s / 30s', notes: '' },
          washAid: { chemical: 'Heico Perma Wash', dilution: '1+40', temp: '20', time: '2:00', agitation: 'Continuous', notes: '' },
          wash: { chemical: 'Archival slot washer', dilution: '', temp: '20', time: '45:00', agitation: 'Flowing', notes: '' },
          toner: { chemical: 'Kodak KRST Selenium', dilution: '1+19', temp: '20', time: '3:00', agitation: 'Continuous', notes: '' }
        },
        finishing: {
          dryingMethod: 'Fiberglass screens, air dry'
        }
      }
    },
    {
      id: 'builtin-ilford-rc-mg',
      name: 'Starter: Ilford MG RC + Multigrade Dev 1+9',
      builtin: true,
      data: {
        units: { temp: 'C', dim: 'in', timing: 'sec' },
        enlarger: {
          model: '',
          headType: 'Diffuser',
          lens: '',
          fStop: 'f/8',
          carrier: '',
          paperSize: '8\u00d710"'
        },
        paper: {
          name: 'Ilford MG RC Deluxe',
          base: 'RC',
          surface: 'Pearl / Semi-Matte',
          batch: '',
          contrastMode: 'single'
        },
        chemistry: {
          dev2Enabled: false,
          stopEnabled: true,
          fixerTwoBath: false,
          washAidEnabled: false,
          toningEnabled: false,
          dev: { chemical: 'Ilford Multigrade Developer', dilution: '1+9', temp: '20', time: '1:00', agitation: 'Continuous', notes: '' },
          dev2: makeEmptyBath(),
          stop: { chemical: 'Ilford Ilfostop', dilution: '1+19', temp: '20', time: '0:15', agitation: 'Continuous', notes: '' },
          fixer: { chemical: 'Ilford Rapid Fixer', dilution: '1+4', temp: '20', time: '1:00', agitation: 'Continuous', notes: '' },
          washAid: makeEmptyBath(),
          wash: { chemical: 'Running water tray', dilution: '', temp: '20', time: '4:00', agitation: 'Flowing', notes: '' },
          toner: makeEmptyBath()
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
        } else if (isPlainObject(target[k]) && isPlainObject(src[k])) {
          mergeStrings(target[k], src[k]);
        }
      }
    }
  }

  function normalizeState(raw) {
    var base = createEmptyState();
    if (!isPlainObject(raw)) return base;

    if (raw.id !== undefined) base.id = String(raw.id || '');
    if (isPlainObject(raw.units)) {
      base.units.temp = raw.units.temp === 'F' ? 'F' : 'C';
      base.units.dim = raw.units.dim === 'cm' ? 'cm' : 'in';
      base.units.timing = raw.units.timing === 'stop' ? 'stop' : 'sec';
    }
    mergeStrings(base.print, raw.print);
    mergeStrings(base.enlarger, raw.enlarger);
    mergeStrings(base.paper, raw.paper);

    /* Backward compatibility for legacy single imageArea field (e.g. "7×9") */
    if (isPlainObject(raw.enlarger) && raw.enlarger.imageArea && !base.enlarger.imageLength && !base.enlarger.imageHeight) {
      var legacyParts = String(raw.enlarger.imageArea).match(/(\d+(?:\.\d+)?)\s*[x\u00d7*]\s*(\d+(?:\.\d+)?)/i);
      if (legacyParts) {
        base.enlarger.imageLength = legacyParts[1];
        base.enlarger.imageHeight = legacyParts[2];
      }
    }

    var validModes = { single: 1, split: 1, graded: 1 };
    if (!validModes[base.paper.contrastMode]) base.paper.contrastMode = 'single';
    if (base.paper.base !== 'RC' && base.paper.base !== 'FB') base.paper.base = 'FB';

    var validAspects = { '4:5': 1, '5:4': 1, '2:3': 1, '3:2': 1, '5:7': 1, '7:5': 1, '1:1': 1, 'none': 1 };
    if (!validAspects[base.enlarger.sketchAspect]) base.enlarger.sketchAspect = '4:5';

    if (isPlainObject(raw.exposure)) {
      if (Array.isArray(raw.exposure.steps)) {
        base.exposure.steps = raw.exposure.steps.map(function (st) {
          var s = makeEmptyStep();
          if (isPlainObject(st)) {
            if (st.action === 'Dodge') {
              s.action = 'Dodge';
            } else if (st.action === 'Burn' || st.action === 'Edge Burn') {
              s.action = 'Burn';
            }
            if (st.area !== undefined && st.area !== null) s.area = String(st.area);
            if (st.amount !== undefined && st.amount !== null) s.amount = String(st.amount);
            if (st.pass === 'soft' || st.pass === 'hard' || st.pass === 'base') {
              s.pass = st.pass;
            }
            if (st.technique !== undefined && st.technique !== null) {
              s.technique = String(st.technique);
            } else {
              var legacyTech = [st.grade, st.tool].filter(function (x) {
                return x !== undefined && x !== null && String(x).trim() !== '';
              }).join(' \u00b7 ');
              if (legacyTech) s.technique = legacyTech;
            }
          }
          return s;
        });
      }
    }

    if (isPlainObject(raw.chemistry)) {
      mergeStrings(base.chemistry, raw.chemistry);
      if (!Object.prototype.hasOwnProperty.call(raw.chemistry, 'stopEnabled')) {
        var stBath = base.chemistry.stop;
        base.chemistry.stopEnabled = Boolean(
          stBath && (stBath.chemical || stBath.dilution || stBath.temp || stBath.time || stBath.agitation || stBath.notes)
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
      enlarger: {
        model: s.enlarger.model,
        headType: s.enlarger.headType,
        lens: s.enlarger.lens,
        fStop: s.enlarger.fStop,
        carrier: s.enlarger.carrier,
        paperSize: s.enlarger.paperSize
      },
      paper: {
        name: s.paper.name,
        base: s.paper.base,
        surface: s.paper.surface,
        batch: '',
        contrastMode: s.paper.contrastMode
      },
      chemistry: (function () {
        var c = deepClone(s.chemistry);
        var bKeys = ['dev', 'dev2', 'stop', 'fixer', 'washAid', 'wash', 'toner'];
        for (var bi = 0; bi < bKeys.length; bi++) {
          if (c[bKeys[bi]]) c[bKeys[bi]].notes = '';
        }
        return c;
      })(),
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
      next.units.timing = kitData.units.timing === 'stop' ? 'stop' : 'sec';
    }
    if (isPlainObject(kitData.enlarger)) {
      var ek = ['model', 'headType', 'lens', 'fStop', 'carrier', 'paperSize'];
      for (var i = 0; i < ek.length; i++) {
        var key = ek[i];
        if (kitData.enlarger[key] !== undefined && kitData.enlarger[key] !== null) {
          next.enlarger[key] = String(kitData.enlarger[key]);
        }
      }
    }
    if (isPlainObject(kitData.paper)) {
      var pk = ['name', 'base', 'surface', 'contrastMode'];
      for (var j = 0; j < pk.length; j++) {
        var pkey = pk[j];
        if (kitData.paper[pkey] !== undefined && kitData.paper[pkey] !== null) {
          next.paper[pkey] = String(kitData.paper[pkey]);
        }
      }
      if (kitData.paper.batch) {
        next.paper.batch = String(kitData.paper.batch);
      }
      if (next.paper.base !== 'RC' && next.paper.base !== 'FB') next.paper.base = 'FB';
      if (next.paper.contrastMode !== 'single' && next.paper.contrastMode !== 'split' && next.paper.contrastMode !== 'graded') {
        next.paper.contrastMode = 'single';
      }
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
      var baths = ['dev', 'dev2', 'stop', 'fixer', 'washAid', 'wash', 'toner'];
      var fields = ['chemical', 'dilution', 'temp', 'time', 'agitation'];
      for (var bi2 = 0; bi2 < baths.length; bi2++) {
        var bKey = baths[bi2];
        var srcB = kitData.chemistry[bKey];
        if (isPlainObject(srcB)) {
          for (var bf = 0; bf < fields.length; bf++) {
            var fKey = fields[bf];
            if (srcB[fKey] !== undefined && srcB[fKey] !== null) {
              next.chemistry[bKey][fKey] = String(srcB[fKey]);
            }
          }
          if (srcB.notes) {
            next.chemistry[bKey].notes = String(srcB.notes);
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

  function loadPrints() {
    var list = readJson(KEYS.prints, []);
    if (!Array.isArray(list)) return [];
    return list.filter(function (item) { return isPlainObject(item) && isPlainObject(item.data); });
  }

  function savePrints(list) {
    return writeJson(KEYS.prints, list);
  }

  function loadKits() {
    var list = readJson(KEYS.kits, []);
    if (!Array.isArray(list)) return [];
    return list.filter(function (item) { return isPlainObject(item) && isPlainObject(item.data) && item.name; });
  }

  function saveKits(list) {
    return writeJson(KEYS.kits, list);
  }

  function loadSafelight() {
    try {
      if (!storageAvailable()) return false;
      return window.localStorage.getItem(KEYS.safelight) === '1';
    } catch (err) {
      return false;
    }
  }

  function saveSafelight(on) {
    try {
      if (!storageAvailable()) return false;
      window.localStorage.setItem(KEYS.safelight, on ? '1' : '0');
      return true;
    } catch (err) {
      return false;
    }
  }

  /* Darkroom math helpers */
  function parseNumber(str) {
    if (str === null || str === undefined) return null;
    var s = String(str).trim().replace(/\u2212/g, '-').replace(/,/g, '.');
    var m = s.match(/^[+-]?\d+(?:\.\d+)?/);
    if (!m) return null;
    var n = parseFloat(m[0]);
    return isFinite(n) ? n : null;
  }

  function round1(n) {
    return Math.round(n * 10) / 10;
  }

  function formatSec(n) {
    var r = round1(n);
    return r.toFixed(1) + 's';
  }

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

  var VULGAR_FRACTIONS = {
    '\u00bc': ' 1/4',
    '\u00bd': ' 1/2',
    '\u00be': ' 3/4',
    '\u2153': ' 1/3',
    '\u2154': ' 2/3',
    '\u2159': ' 1/6',
    '\u215a': ' 5/6',
    '\u215b': ' 1/8',
    '\u215c': ' 3/8',
    '\u215d': ' 5/8',
    '\u215e': ' 7/8'
  };

  function parseStopFraction(str) {
    if (str === null || str === undefined) return null;
    var raw = String(str).trim().toLowerCase();
    if (!raw) return null;
    /* Reject explicit seconds suffixes so "+6s" is never interpreted as 6 stops */
    if (/\d\s*(?:sec(?:onds?)?|s)$/i.test(raw)) return null;

    var s = raw
      .replace(/,/g, '.')
      .replace(/stops?|f-stops?|f\/|st/g, '')
      .replace(/\u2212/g, '-')
      .replace(/[\u00bc\u00bd\u00be\u2153\u2154\u2159\u215a\u215b\u215c\u215d\u215e]/g, function (ch) {
        return VULGAR_FRACTIONS[ch] || ch;
      })
      .replace(/\s+/g, ' ')
      .trim();
    if (!s) return null;

    var sign = 1;
    if (s.charAt(0) === '-') {
      sign = -1;
      s = s.slice(1).trim();
    } else if (s.charAt(0) === '+') {
      s = s.slice(1).trim();
    }
    if (!s) return null;

    /* Mixed fraction e.g. "1 1/3" */
    var mixed = s.match(/^(\d+(?:\.\d+)?)\s+(\d+)\s*\/\s*(\d+)$/);
    if (mixed) {
      var denM = parseFloat(mixed[3]);
      if (denM === 0) return null;
      return sign * (parseFloat(mixed[1]) + parseFloat(mixed[2]) / denM);
    }

    /* Simple fraction e.g. "1/3" */
    var frac = s.match(/^(\d+)\s*\/\s*(\d+)$/);
    if (frac) {
      var den = parseFloat(frac[2]);
      if (den === 0) return null;
      return sign * (parseFloat(frac[1]) / den);
    }

    /* Plain decimal e.g. "0.5" or "1" */
    if (/^\d+(?:\.\d+)?$/.test(s)) {
      return sign * parseFloat(s);
    }
    return null;
  }

  function computeFStopSeconds(baseSec, action, amountStr) {
    if (baseSec === null || baseSec === undefined || !isFinite(baseSec) || baseSec <= 0) {
      return null;
    }
    var stops = parseStopFraction(amountStr);
    if (stops === null || stops === 0) return null;

    var mag = Math.abs(stops);
    if (action === 'Dodge') {
      var hold = baseSec * (1 - Math.pow(2, -mag));
      return '-' + round1(hold).toFixed(1) + 's';
    }
    /* Burn (always additive even if user typed "-1/2") */
    var delta = baseSec * (Math.pow(2, mag) - 1);
    return '+' + round1(delta).toFixed(1) + 's';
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

  function formatDim(n) {
    var r = Math.round(Math.max(0, n) * 100) / 100;
    return String(r);
  }

  function convertDim(val, fromUnit, toUnit) {
    if (fromUnit === toUnit) return val === null || val === undefined ? '' : String(val);
    var s = String(val === null || val === undefined ? '' : val).trim();
    if (!s) return '';
    var norm = s.replace(/,/g, '.');
    if (!/^\d+(?:\.\d+)?$/.test(norm)) return s;
    var n = parseFloat(norm);
    if (!isFinite(n) || n < 0) return s;
    var out = fromUnit === 'in' && toUnit === 'cm' ? n * 2.54 : n / 2.54;
    return formatDim(out);
  }

  function parsePaperSize(str, targetDimUnit) {
    if (str === null || str === undefined) return null;
    var s = String(str).trim();
    if (!s) return null;
    var m = s.match(/(\d+(?:\.\d+)?)\s*[x\u00d7*]\s*(\d+(?:\.\d+)?)\s*(mm|cm|in|"|\u2033)?/i);
    if (!m) return null;
    var a = parseFloat(m[1]);
    var b = parseFloat(m[2]);
    if (!isFinite(a) || !isFinite(b) || a <= 0 || b <= 0) return null;
    var unitToken = m[3] ? m[3].toLowerCase() : '';
    var srcUnit = targetDimUnit === 'cm' ? 'cm' : 'in';
    if (unitToken === '"' || unitToken === '\u2033' || unitToken === 'in') {
      srcUnit = 'in';
    } else if (unitToken === 'cm') {
      srcUnit = 'cm';
    } else if (unitToken === 'mm') {
      srcUnit = 'mm';
    }
    var dstUnit = targetDimUnit === 'cm' ? 'cm' : 'in';
    var factor = 1;
    if (srcUnit === 'in' && dstUnit === 'cm') factor = 2.54;
    else if (srcUnit === 'cm' && dstUnit === 'in') factor = 1 / 2.54;
    else if (srcUnit === 'mm' && dstUnit === 'cm') factor = 0.1;
    else if (srcUnit === 'mm' && dstUnit === 'in') factor = 1 / 25.4;
    return { a: a * factor, b: b * factor };
  }

  function computeCenteredMargins(paperSizeStr, imageLengthStr, imageHeightStr, dimUnit) {
    var paper = parsePaperSize(paperSizeStr, dimUnit);
    var imgL = parseNumber(imageLengthStr);
    var imgH = parseNumber(imageHeightStr);
    if (!paper || imgL === null || imgH === null || imgL <= 0 || imgH <= 0) {
      return null;
    }
    var shortSide = Math.min(paper.a, paper.b);
    var longSide = Math.max(paper.a, paper.b);
    var paperL = paper.a;
    var paperH = paper.b;
    if (imgL > imgH) {
      paperL = longSide;
      paperH = shortSide;
    } else if (imgL < imgH) {
      paperL = shortSide;
      paperH = longSide;
    }
    var hMargin = (paperL - imgL) / 2;
    var vMargin = (paperH - imgH) / 2;
    if (hMargin < -1e-6 || vMargin < -1e-6) {
      return { overflow: true, paperL: paperL, paperH: paperH };
    }
    var hStr = formatDim(hMargin);
    var vStr = formatDim(vMargin);
    return {
      overflow: false,
      top: vStr,
      bottom: vStr,
      left: hStr,
      right: hStr,
      paperL: paperL,
      paperH: paperH
    };
  }

  function getEffectiveBaseSeconds(state) {
    var p = (state && state.paper) ? state.paper : {};
    if (p.contrastMode === 'split') {
      var soft = parseNumber(p.splitSoftTime);
      var hard = parseNumber(p.splitHardTime);
      var total = (soft !== null && hard !== null) ? round1(soft + hard) : (soft !== null ? soft : hard);
      return {
        mode: 'split',
        single: null,
        soft: soft,
        hard: hard,
        total: total
      };
    }
    var base = parseNumber(p.baseTime);
    return {
      mode: p.contrastMode === 'graded' ? 'graded' : 'single',
      single: base,
      soft: null,
      hard: null,
      total: base
    };
  }

  /* JSON export / import helpers */
  function serializeBackup(kind, payload) {
    if (kind === 'sheet') {
      return JSON.stringify({
        app: 'zjwang-darkroom-log',
        v: SCHEMA_VERSION,
        kind: 'sheet',
        exportedAt: new Date().toISOString(),
        sheet: normalizeState(payload)
      }, null, 2);
    }
    if (kind === 'kit') {
      return JSON.stringify({
        app: 'zjwang-darkroom-log',
        v: SCHEMA_VERSION,
        kind: 'kit',
        exportedAt: new Date().toISOString(),
        kit: payload
      }, null, 2);
    }
    return JSON.stringify({
      app: 'zjwang-darkroom-log',
      v: SCHEMA_VERSION,
      kind: 'backup',
      exportedAt: new Date().toISOString(),
      prints: payload.prints || [],
      kits: payload.kits || []
    }, null, 2);
  }

  function parseImportedJson(text) {
    try {
      var obj = JSON.parse(text);
      if (!isPlainObject(obj)) return null;
      if (obj.kind === 'backup' || (Array.isArray(obj.prints) || Array.isArray(obj.kits))) {
        return {
          kind: 'backup',
          prints: Array.isArray(obj.prints) ? obj.prints : [],
          kits: Array.isArray(obj.kits) ? obj.kits : []
        };
      }
      if (obj.kind === 'sheet' && isPlainObject(obj.sheet)) {
        return { kind: 'sheet', data: normalizeState(obj.sheet) };
      }
      if (obj.kind === 'kit' && isPlainObject(obj.kit)) {
        return { kind: 'kit', name: String(obj.kit.name || 'Imported Kit'), data: obj.kit.data || obj.kit };
      }
      if (obj.kind === 'kit' && isPlainObject(obj.enlarger)) {
        return { kind: 'kit', name: 'Imported Kit', data: obj };
      }
      if (isPlainObject(obj.print) || isPlainObject(obj.paper) || isPlainObject(obj.enlarger)) {
        return { kind: 'sheet', data: normalizeState(obj) };
      }
      return null;
    } catch (err) {
      return null;
    }
  }

  var api = {
    SCHEMA_VERSION: SCHEMA_VERSION,
    KEYS: KEYS,
    BUILTIN_KITS: BUILTIN_KITS,
    formatToday: formatToday,
    generateId: generateId,
    deepClone: deepClone,
    makeEmptyStep: makeEmptyStep,
    createEmptyState: createEmptyState,
    createBlankWorksheetState: createBlankWorksheetState,
    createSampleState: createSampleState,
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
    loadPrints: loadPrints,
    savePrints: savePrints,
    loadKits: loadKits,
    saveKits: saveKits,
    loadSafelight: loadSafelight,
    saveSafelight: saveSafelight,
    parseNumber: parseNumber,
    parseStopFraction: parseStopFraction,
    computeFStopSeconds: computeFStopSeconds,
    convertTemp: convertTemp,
    convertDim: convertDim,
    parsePaperSize: parsePaperSize,
    computeCenteredMargins: computeCenteredMargins,
    getEffectiveBaseSeconds: getEffectiveBaseSeconds,
    formatSec: formatSec,
    parseDilutionNumber: parseDilutionNumber,
    formatDilutionFromNumber: formatDilutionFromNumber,
    parseBathTimeParts: parseBathTimeParts,
    formatBathTimeParts: formatBathTimeParts,
    parseFStopNumber: parseFStopNumber,
    formatFStopNumber: formatFStopNumber,
    serializeBackup: serializeBackup,
    parseImportedJson: parseImportedJson
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.DarkroomLogStorage = api;
  }
})(typeof window !== 'undefined' ? window : null);
