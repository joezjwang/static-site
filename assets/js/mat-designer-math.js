/* Mat Board Designer — Pure Math, Presets, Formatting & Safety Diagnostics
 * Dual-mode: browser global (window.MatDesignerMath) and CommonJS (Node tests).
 * All canonical state dimensions are stored in millimeters (mm).
 */
(function (root) {
  'use strict';

  var MM_PER_IN = 25.4;

  var PAPER_PRESETS = [
    // Imperial (in)
    { id: 'na-5x7',    region: 'na', label: '5×7"',              w: 5 * MM_PER_IN,  h: 7 * MM_PER_IN },
    { id: 'na-8x10',   region: 'na', label: '8×10"',             w: 8 * MM_PER_IN,  h: 10 * MM_PER_IN },
    { id: 'na-11x14',  region: 'na', label: '11×14"',            w: 11 * MM_PER_IN, h: 14 * MM_PER_IN },
    { id: 'na-16x20',  region: 'na', label: '16×20"',            w: 16 * MM_PER_IN, h: 20 * MM_PER_IN },
    { id: 'na-20x24',  region: 'na', label: '20×24"',            w: 20 * MM_PER_IN, h: 24 * MM_PER_IN },
    // Metric & ISO (cm)
    { id: 'eu-13x18',  region: 'eu', label: '13×18 cm',          w: 130, h: 180 },
    { id: 'eu-18x24',  region: 'eu', label: '18×24 cm',          w: 180, h: 240 },
    { id: 'eu-20x25',  region: 'eu', label: '20×25 cm',          w: 200, h: 250 },
    { id: 'eu-24x30',  region: 'eu', label: '24×30 cm',          w: 240, h: 300 },
    { id: 'eu-30x40',  region: 'eu', label: '30×40 cm',          w: 300, h: 400 },
    { id: 'eu-a4',     region: 'eu', label: 'A4 (21×29.7 cm)',   w: 210, h: 297 },
    { id: 'eu-a3',     region: 'eu', label: 'A3 (29.7×42 cm)',   w: 297, h: 420 },
    { id: 'eu-a3p',    region: 'eu', label: 'A3+ (32.9×48.3 cm)', w: 329, h: 483 },
    { id: 'eu-30x30',  region: 'eu', label: '30×30 cm (Square)', w: 300, h: 300 }
  ];

  var FRAME_PRESETS = [
    // Imperial (in)
    { id: 'na-8x10',   region: 'na', label: '8×10"',              w: 8 * MM_PER_IN,   h: 10 * MM_PER_IN },
    { id: 'na-8.5x11', region: 'na', label: '8 1/2×11"',          w: 8.5 * MM_PER_IN, h: 11 * MM_PER_IN },
    { id: 'na-11x14',  region: 'na', label: '11×14"',             w: 11 * MM_PER_IN,  h: 14 * MM_PER_IN },
    { id: 'na-12x12',  region: 'na', label: '12×12" (Square)',    w: 12 * MM_PER_IN,  h: 12 * MM_PER_IN },
    { id: 'na-14x18',  region: 'na', label: '14×18"',             w: 14 * MM_PER_IN,  h: 18 * MM_PER_IN },
    { id: 'na-16x16',  region: 'na', label: '16×16" (Square)',    w: 16 * MM_PER_IN,  h: 16 * MM_PER_IN },
    { id: 'na-16x20',  region: 'na', label: '16×20"',             w: 16 * MM_PER_IN,  h: 20 * MM_PER_IN },
    { id: 'na-18x24',  region: 'na', label: '18×24"',             w: 18 * MM_PER_IN,  h: 24 * MM_PER_IN },
    { id: 'na-20x24',  region: 'na', label: '20×24"',             w: 20 * MM_PER_IN,  h: 24 * MM_PER_IN },
    { id: 'na-24x30',  region: 'na', label: '24×30"',             w: 24 * MM_PER_IN,  h: 30 * MM_PER_IN },
    // Metric & ISO (cm)
    { id: 'eu-18x24',  region: 'eu', label: '18×24 cm',           w: 180, h: 240 },
    { id: 'eu-24x30',  region: 'eu', label: '24×30 cm',           w: 240, h: 300 },
    { id: 'eu-30x40',  region: 'eu', label: '30×40 cm',           w: 300, h: 400 },
    { id: 'eu-40x50',  region: 'eu', label: '40×50 cm',           w: 400, h: 500 },
    { id: 'eu-50x70',  region: 'eu', label: '50×70 cm',           w: 500, h: 700 },
    { id: 'eu-60x80',  region: 'eu', label: '60×80 cm',           w: 600, h: 800 },
    { id: 'eu-70x100', region: 'eu', label: '70×100 cm',          w: 700, h: 1000 },
    { id: 'eu-a4',     region: 'eu', label: 'A4 (21×29.7 cm)',    w: 210, h: 297 },
    { id: 'eu-a3',     region: 'eu', label: 'A3 (29.7×42 cm)',    w: 297, h: 420 },
    { id: 'eu-a2',     region: 'eu', label: 'A2 (42×59.4 cm)',    w: 420, h: 594 },
    { id: 'eu-a1',     region: 'eu', label: 'A1 (59.4×84.1 cm)',  w: 594, h: 841 },
    { id: 'eu-30x30',  region: 'eu', label: '30×30 cm (Square)',  w: 300, h: 300 },
    { id: 'eu-50x50',  region: 'eu', label: '50×50 cm (Square)',  w: 500, h: 500 }
  ];

  var MAT_COLORS = [
    { id: 'bright-white',  label: 'Polar White',    hex: '#fafaf9', bevelLight: '#ffffff', bevelDark: '#dfded8', backHex: '#f6f5f1', isDark: false },
    { id: 'natural-white', label: 'Natural White',  hex: '#f4f1ea', bevelLight: '#fcfbf7', bevelDark: '#d6d1c6', backHex: '#efeae0', isDark: false },
    { id: 'warm-cotton',   label: 'Warm Cotton',    hex: '#ece5d6', bevelLight: '#f8f4ec', bevelDark: '#ccc2ae', backHex: '#e6decb', isDark: false },
    { id: 'antique-cream', label: 'Antique Cream',  hex: '#e4d8bf', bevelLight: '#f5eee0', bevelDark: '#c0b296', backHex: '#dfd3b9', isDark: false },
    { id: 'china-yellow',  label: 'China Yellow',   hex: '#e2b84b', bevelLight: '#f8eed0', bevelDark: '#c49b34', backHex: '#efe5c8', isDark: false },
    { id: 'dove-gray',     label: 'Dove Gray',      hex: '#d4d6d4', bevelLight: '#ededeb', bevelDark: '#afb2af', backHex: '#cfd1cf', isDark: false },
    { id: 'museum-gray',   label: 'Museum Gray',    hex: '#a5a7a6', bevelLight: '#e6e7e5', bevelDark: '#7f8280', backHex: '#dadcd9', isDark: false },
    { id: 'slate-gray',    label: 'Slate Gray',     hex: '#555b60', bevelLight: '#eceeea', bevelDark: '#3d4246', backHex: '#d8dbdd', isDark: true },
    { id: 'dark-green',    label: 'Dark Green',     hex: '#1f3a2e', bevelLight: '#f3f1ea', bevelDark: '#cfd0c8', backHex: '#e4e8e4', isDark: true },
    { id: 'charcoal',      label: 'Charcoal Black', hex: '#27282a', bevelLight: '#f4f2ec', bevelDark: '#d8d4ca', backHex: '#ebe8e0', isDark: true }
  ];

  var FRAME_STYLES = [
    { id: 'black',    label: 'Matte Black',    outer: '#1b1b1c', mid: '#262628', inner: '#121213', widthMm: 22 },
    { id: 'white',    label: 'Gallery White',  outer: '#eeede9', mid: '#f8f7f4', inner: '#d0cec7', widthMm: 22 },
    { id: 'oak',      label: 'Natural Oak',    outer: '#cfb48a', mid: '#dcc59f', inner: '#a4875d', widthMm: 22 },
    { id: 'maple',    label: 'Warm Maple',     outer: '#c29b6b', mid: '#d1ae80', inner: '#946e42', widthMm: 22 },
    { id: 'walnut',   label: 'Walnut',         outer: '#4d3626', mid: '#624633', inner: '#312116', widthMm: 24 },
    { id: 'espresso', label: 'Espresso',       outer: '#2a211d', mid: '#3a2e28', inner: '#1a1411', widthMm: 24 },
    { id: 'silver',   label: 'Brushed Silver', outer: '#9fa3a8', mid: '#c1c5ca', inner: '#6c7075', widthMm: 14 },
    { id: 'pewter',   label: 'Pewter Metal',   outer: '#565a5f', mid: '#72777d', inner: '#3b3e42', widthMm: 14 },
    { id: 'brass',    label: 'Antique Brass',  outer: '#9f8452', mid: '#baa06d', inner: '#735c33', widthMm: 16 },
    { id: 'none',     label: 'Frameless',      outer: 'transparent', mid: 'transparent', inner: 'transparent', widthMm: 0 }
  ];

  // Real-world scale reference objects (canonical mm dimensions)
  var SCALE_REFS = [
    { id: 'none',        label: 'No Scale Ref',        w: 0,     h: 0 },
    { id: 'credit-card', label: 'Credit Card',         w: 85.6,  h: 53.98 },
    { id: 'film-35mm',   label: '35mm Film Roll',      w: 31,    h: 47.5 },
    { id: 'smartphone',  label: 'Smartphone (6.1")',   w: 71.5,  h: 147 },
    { id: 'soda-can',    label: 'Soda Can (12 oz)',    w: 66,    h: 122 },
    { id: 'paper-sheet', label: 'A4 / Letter Sheet',   w: 210,   h: 297, wIn: 215.9, hIn: 279.4 }
  ];

  // Effective CSS pixels per inch after typical OS display scaling
  var MONITOR_PRESETS = [
    { id: 'std-96',    label: 'Standard 96 PPI (24" 1080p)',        ppi: 96 },
    { id: 'qhd-27',    label: '27" 1440p / 4K @ 150% (109 PPI)',    ppi: 109 },
    { id: 'uhd-32',    label: '32" 4K @ 125% (110 PPI)',            ppi: 110 },
    { id: 'laptop-14', label: '14–16" MacBook / HiDPI (127 PPI)',   ppi: 127 },
    { id: 'fhd-27',    label: '27" 1080p (82 PPI)',                 ppi: 82 }
  ];

  var SCENARIO_PRESETS = [
    {
      id: 'na-11x14-16x20',
      label: '11×14 → 16×20"',
      patch: {
        unit: 'in',
        paperPreset: 'na-11x14',
        framePreset: 'na-16x20',
        paperW: 11 * MM_PER_IN,
        paperH: 14 * MM_PER_IN,
        imageW: 8.5 * MM_PER_IN,
        imageH: 10.625 * MM_PER_IN,
        frameW: 16 * MM_PER_IN,
        frameH: 20 * MM_PER_IN,
        mountStyle: 'overlap',
        overlap: 0.125 * MM_PER_IN,
        revealSide: 0.25 * MM_PER_IN,
        revealTop: 0.25 * MM_PER_IN,
        revealBottom: 0.625 * MM_PER_IN,
        balanceMode: 'optical',
        bottomWeight: 1.0 * MM_PER_IN,
        rabbet: 0.25 * MM_PER_IN,
        imgPosMode: 'centered'
      }
    },
    {
      id: 'na-8x10-11x14',
      label: '8×10 → 11×14"',
      patch: {
        unit: 'in',
        paperPreset: 'na-8x10',
        framePreset: 'na-11x14',
        paperW: 8 * MM_PER_IN,
        paperH: 10 * MM_PER_IN,
        imageW: 6.5 * MM_PER_IN,
        imageH: 8.125 * MM_PER_IN,
        frameW: 11 * MM_PER_IN,
        frameH: 14 * MM_PER_IN,
        mountStyle: 'overlap',
        overlap: 0.125 * MM_PER_IN,
        revealSide: 0.25 * MM_PER_IN,
        revealTop: 0.25 * MM_PER_IN,
        revealBottom: 0.5 * MM_PER_IN,
        balanceMode: 'optical',
        bottomWeight: 0.75 * MM_PER_IN,
        rabbet: 0.25 * MM_PER_IN,
        imgPosMode: 'centered'
      }
    },
    {
      id: 'eu-24x30-40x50',
      label: '24×30 → 40×50 cm',
      patch: {
        unit: 'mm',
        paperPreset: 'eu-24x30',
        framePreset: 'eu-40x50',
        paperW: 240,
        paperH: 300,
        imageW: 190,
        imageH: 238,
        frameW: 400,
        frameH: 500,
        mountStyle: 'overlap',
        overlap: 4,
        revealSide: 6,
        revealTop: 6,
        revealBottom: 16,
        balanceMode: 'optical',
        bottomWeight: 26,
        rabbet: 6,
        imgPosMode: 'centered'
      }
    },
    {
      id: 'eu-30x40-50x70',
      label: '30×40 → 50×70 cm',
      patch: {
        unit: 'mm',
        paperPreset: 'eu-30x40',
        framePreset: 'eu-50x70',
        paperW: 300,
        paperH: 400,
        imageW: 240,
        imageH: 320,
        frameW: 500,
        frameH: 700,
        mountStyle: 'overlap',
        overlap: 4,
        revealSide: 8,
        revealTop: 8,
        revealBottom: 18,
        balanceMode: 'optical',
        bottomWeight: 40,
        rabbet: 6,
        imgPosMode: 'centered'
      }
    },
    {
      id: 'eu-a4-a3',
      label: 'A4 → A3',
      patch: {
        unit: 'mm',
        paperPreset: 'eu-a4',
        framePreset: 'eu-a3',
        paperW: 210,
        paperH: 297,
        imageW: 160,
        imageH: 220,
        frameW: 297,
        frameH: 420,
        mountStyle: 'overlap',
        overlap: 3,
        revealSide: 6,
        revealTop: 6,
        revealBottom: 15,
        balanceMode: 'optical',
        bottomWeight: 24,
        rabbet: 6,
        imgPosMode: 'centered'
      }
    },
    {
      id: 'eu-square-50',
      label: '6×6 Square → 50×50 cm',
      patch: {
        unit: 'mm',
        paperPreset: 'eu-30x30',
        framePreset: 'eu-50x50',
        paperW: 300,
        paperH: 300,
        imageW: 240,
        imageH: 240,
        frameW: 500,
        frameH: 500,
        mountStyle: 'reveal',
        overlap: 4,
        revealSide: 8,
        revealTop: 8,
        revealBottom: 18,
        balanceMode: 'optical',
        bottomWeight: 24,
        rabbet: 6,
        imgPosMode: 'centered'
      }
    },
    {
      id: 'sig-reveal-na',
      label: 'Border Reveal (11×14 → 16×20")',
      patch: {
        unit: 'in',
        paperPreset: 'na-11x14',
        framePreset: 'na-16x20',
        paperW: 11 * MM_PER_IN,
        paperH: 14 * MM_PER_IN,
        imageW: 8.5 * MM_PER_IN,
        imageH: 10.625 * MM_PER_IN,
        frameW: 16 * MM_PER_IN,
        frameH: 20 * MM_PER_IN,
        mountStyle: 'reveal',
        overlap: 0.125 * MM_PER_IN,
        revealSide: 0.25 * MM_PER_IN,
        revealTop: 0.25 * MM_PER_IN,
        revealBottom: 0.625 * MM_PER_IN,
        balanceMode: 'optical',
        bottomWeight: 1.0 * MM_PER_IN,
        rabbet: 0.25 * MM_PER_IN,
        imgPosMode: 'centered'
      }
    }
  ];

  function createDefaultState() {
    var base = SCENARIO_PRESETS[0].patch;
    return {
      title: '',
      unit: base.unit,
      snap: true,
      viewMode: 'front', // 'front' | 'back'
      sampleId: 'alpine', // 'alpine' | 'architecture' | 'minimal'
      photoFit: 'cover', // 'cover' | 'contain'
      paperPreset: base.paperPreset,
      framePreset: base.framePreset,
      paperW: base.paperW,
      paperH: base.paperH,
      imageW: base.imageW,
      imageH: base.imageH,
      imgPosMode: 'centered', // 'centered' | 'custom'
      imgPaperTop: 1.6875 * MM_PER_IN,
      imgPaperLeft: 1.25 * MM_PER_IN,
      frameW: base.frameW,
      frameH: base.frameH,
      mountStyle: base.mountStyle, // 'overlap' | 'reveal'
      overlap: base.overlap,
      revealSide: base.revealSide,
      revealTop: base.revealTop,
      revealBottom: base.revealBottom,
      balanceMode: base.balanceMode, // 'optical' | 'centered' | 'custom'
      bottomWeight: base.bottomWeight,
      customTop: 3.5 * MM_PER_IN,
      customLeft: 3.875 * MM_PER_IN,
      rabbet: base.rabbet,
      ply: '4-ply', // '4-ply' | '8-ply'
      matColor: 'natural-white',
      frameStyle: 'black',
      showDimensions: true,
      showRabbet: true,
      showPaperXray: false,
      scaleMode: 'fit', // 'fit' | 'actual'
      monitorPpi: 96,
      monitorCalibrated: false,
      scaleRef: 'none'
    };
  }

  function gcd(a, b) {
    a = Math.abs(a);
    b = Math.abs(b);
    while (b !== 0) {
      var t = a % b;
      a = b;
      b = t;
    }
    return a || 1;
  }

  function roundTo(val, decimals) {
    var f = Math.pow(10, decimals);
    return Math.round((val + Number.EPSILON) * f) / f;
  }

  function clamp(val, min, max) {
    if (val < min) return min;
    if (val > max) return max;
    return val;
  }

  function formatInchesFraction(inches, denom) {
    var d = denom || 16;
    if (!isFinite(inches)) return '0"';
    var neg = inches < 0;
    var ticks = Math.round(Math.abs(inches) * d);
    if (ticks === 0) return '0"';
    var whole = Math.floor(ticks / d);
    var rem = ticks % d;
    var out;
    if (rem === 0) {
      out = String(whole) + '"';
    } else {
      var div = gcd(rem, d);
      var num = rem / div;
      var den = d / div;
      out = whole > 0 ? (whole + ' ' + num + '/' + den + '"') : (num + '/' + den + '"');
    }
    return neg ? '-' + out : out;
  }

  function formatDecimal(val, maxDecimals) {
    var r = roundTo(val, maxDecimals);
    if (Object.is(r, -0)) r = 0;
    return String(r);
  }

  function formatValue(mm, unit, opts) {
    var o = opts || {};
    var inches = mm / MM_PER_IN;
    if (unit === 'mm') {
      var decMm = o.unsnapped ? formatDecimal(mm, 1) : String(Math.round(mm * 10) / 10);
      var cm = roundTo(mm / 10, 2);
      return {
        primary: decMm + ' mm',
        secondary: cm + ' cm · ' + formatInchesFraction(inches, 16),
        short: decMm + ' mm',
        num: Number(decMm)
      };
    }
    var frac = formatInchesFraction(inches, 16);
    var decIn = roundTo(inches, 3).toFixed(3).replace(/\.?0+$/, '');
    if (decIn === '-0') decIn = '0';
    var decMmAlt = roundTo(mm, 1);
    return {
      primary: frac,
      secondary: decIn + '" · ' + decMmAlt + ' mm',
      short: frac,
      num: Number(decIn)
    };
  }

  function snapUnitValue(valInUnit, unit, snapEnabled) {
    if (!isFinite(valInUnit)) return 0;
    if (!snapEnabled) {
      return unit === 'in' ? roundTo(valInUnit, 3) : roundTo(valInUnit, 1);
    }
    if (unit === 'in') {
      return Math.round(valInUnit * 16) / 16;
    }
    return Math.round(valInUnit);
  }

  function getFitTrimInUnit(unit) {
    return unit === 'in' ? 1 / 16 : 2;
  }

  function getPresetById(list, id) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function matchPresetId(list, wMm, hMm, toleranceMm) {
    var tol = toleranceMm != null ? toleranceMm : 0.8;
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      var matchNormal = Math.abs(p.w - wMm) <= tol && Math.abs(p.h - hMm) <= tol;
      var matchRotated = Math.abs(p.w - hMm) <= tol && Math.abs(p.h - wMm) <= tol;
      if (matchNormal || matchRotated) return p.id;
    }
    return 'custom';
  }

  function isAlmostEqual(a, b, eps) {
    return Math.abs(a - b) <= (eps || 1e-4);
  }

  /* Core closed-loop calculation in active display unit, converted back to mm.
   * Guarantees:
   *   left + winW + right === outerW
   *   top + winH + bottom === outerH
   *   backLeft === right, backRight === left, backTop === top, backBottom === bottom
   */
  function calculateMat(state) {
    var unit = state.unit === 'mm' ? 'mm' : 'in';
    var factor = unit === 'in' ? MM_PER_IN : 1;
    var snapEnabled = !!state.snap;
    var step = unit === 'in' ? (1 / 16) : 1;

    function toU(mm) { return mm / factor; }
    function toMm(u) { return u * factor; }
    function snapU(u) { return snapUnitValue(u, unit, snapEnabled); }

    var frameW = Math.max(0.5, roundTo(toU(state.frameW), 4));
    var frameH = Math.max(0.5, roundTo(toU(state.frameH), 4));
    var paperW = Math.max(0.1, roundTo(toU(state.paperW), 4));
    var paperH = Math.max(0.1, roundTo(toU(state.paperH), 4));
    var imageW = Math.max(0.1, roundTo(toU(state.imageW), 4));
    var imageH = Math.max(0.1, roundTo(toU(state.imageH), 4));
    var rabbet = Math.max(0, roundTo(toU(state.rabbet), 4));

    var outerW = snapU(Math.max(step, frameW));
    var outerH = snapU(Math.max(step, frameH));
    if (outerW < step) outerW = step;
    if (outerH < step) outerH = step;

    var mountStyle = state.mountStyle === 'reveal' ? 'reveal' : 'overlap';
    var overlap = Math.max(0, roundTo(toU(state.overlap), 4));
    var revealSide = Math.max(0, roundTo(toU(state.revealSide), 4));
    var revealTop = Math.max(0, roundTo(toU(state.revealTop), 4));
    var revealBottom = Math.max(0, roundTo(toU(state.revealBottom), 4));

    var winW, winH, imgOffsetX, imgOffsetY;
    if (mountStyle === 'reveal') {
      winW = snapU(imageW + 2 * revealSide);
      winH = snapU(imageH + revealTop + revealBottom);
      imgOffsetX = roundTo((winW - imageW) / 2, 4);
      // Preserve explicit top reveal so extra bottom reveal lands visibly below the image
      imgOffsetY = roundTo(revealTop, 4);
      if (revealTop + imageH > winH) {
        imgOffsetY = roundTo((winH - imageH) / 2, 4);
      }
    } else {
      winW = snapU(imageW - 2 * overlap);
      winH = snapU(imageH - 2 * overlap);
      imgOffsetX = roundTo((winW - imageW) / 2, 4);
      imgOffsetY = roundTo((winH - imageH) / 2, 4);
    }

    var remX = roundTo(outerW - winW, 4);
    var remY = roundTo(outerH - winH, 4);
    var maxPosRemX = Math.max(0, remX);
    var maxPosRemY = Math.max(0, remY);

    var balanceMode = state.balanceMode || 'optical';
    if (balanceMode !== 'centered' && balanceMode !== 'custom') balanceMode = 'optical';

    var top, bottom, left, right;
    var appliedBottomWeight = 0;

    if (balanceMode === 'centered') {
      left = snapU(remX / 2);
      right = roundTo(remX - left, 4);
      top = snapU(remY / 2);
      bottom = roundTo(remY - top, 4);
    } else if (balanceMode === 'optical') {
      left = snapU(remX / 2);
      right = roundTo(remX - left, 4);
      var requestedExtra = clamp(snapU(toU(state.bottomWeight)), 0, maxPosRemY);
      top = snapU((remY - requestedExtra) / 2);
      if (remY >= 0) {
        top = clamp(top, 0, maxPosRemY);
      }
      bottom = roundTo(remY - top, 4);
      appliedBottomWeight = roundTo(bottom - top, 4);
    } else {
      left = snapU(toU(state.customLeft));
      if (remX >= 0) left = clamp(left, 0, maxPosRemX);
      right = roundTo(remX - left, 4);
      top = snapU(toU(state.customTop));
      if (remY >= 0) top = clamp(top, 0, maxPosRemY);
      bottom = roundTo(remY - top, 4);
      appliedBottomWeight = roundTo(bottom - top, 4);
    }

    // Back-of-mat mirrored dimensions (board flipped horizontally face-down)
    var backTop = top;
    var backBottom = bottom;
    var backLeft = right;
    var backRight = left;

    // Inked image position on the paper sheet (centered or custom offset from top-left of paper)
    var imgPosMode = state.imgPosMode === 'custom' ? 'custom' : 'centered';
    var maxImgOffX = Math.max(0, roundTo(paperW - imageW, 4));
    var maxImgOffY = Math.max(0, roundTo(paperH - imageH, 4));
    var imgPaperLeft, imgPaperTop;
    if (imgPosMode === 'custom') {
      imgPaperLeft = clamp(roundTo(toU(state.imgPaperLeft), 4), 0, maxImgOffX);
      imgPaperTop = clamp(roundTo(toU(state.imgPaperTop), 4), 0, maxImgOffY);
    } else {
      imgPaperLeft = roundTo(maxImgOffX / 2, 4);
      imgPaperTop = roundTo(maxImgOffY / 2, 4);
    }
    var imgPaperRight = roundTo(paperW - imageW - imgPaperLeft, 4);
    var imgPaperBottom = roundTo(paperH - imageH - imgPaperTop, 4);

    // Paper sheet placement behind the mat (paper moves rigidly with the inked image)
    var paperLeft = roundTo(left + imgOffsetX - imgPaperLeft, 4);
    var paperTop = roundTo(top + imgOffsetY - imgPaperTop, 4);
    var paperRight = roundTo(outerW - (paperLeft + paperW), 4);
    var paperBottom = roundTo(outerH - (paperTop + paperH), 4);

    // Clearances between paper edge and window cutout (positive = paper extends safely behind mat)
    var holdLeft = roundTo(left - paperLeft, 4);
    var holdRight = roundTo(right - paperRight, 4);
    var holdTop = roundTo(top - paperTop, 4);
    var holdBottom = roundTo(bottom - paperBottom, 4);

    // Visible borders after frame rabbet lip
    var visTop = roundTo(top - rabbet, 4);
    var visBottom = roundTo(bottom - rabbet, 4);
    var visLeft = roundTo(left - rabbet, 4);
    var visRight = roundTo(right - rabbet, 4);

    // Diagnostics & safety checks
    var diagnostics = [];
    var hasError = false;
    var hasWarn = false;

    function addDiag(level, text) {
      if (level === 'error') hasError = true;
      if (level === 'warn') hasWarn = true;
      diagnostics.push({ level: level, text: text });
    }

    if (winW <= 0 || winH <= 0) {
      addDiag('error', 'Window opening is zero or negative. Reduce overlap or increase image size.');
    } else if (winW >= outerW || winH >= outerH) {
      addDiag('error', 'Window opening (' + formatValue(toMm(winW), unit).short + ' × ' + formatValue(toMm(winH), unit).short + ') does not fit inside outer mat blank (' + formatValue(toMm(outerW), unit).short + ' × ' + formatValue(toMm(outerH), unit).short + '). Choose a larger frame or smaller image.');
    }

    if (winW > 0 && winH > 0) {
      if (mountStyle === 'overlap') {
        if (winW >= paperW || winH >= paperH) {
          addDiag('error', 'Window opening is as wide or taller than the print paper — the print will fall through the mat.');
        } else if (holdLeft <= 0 || holdRight <= 0 || holdTop <= 0 || holdBottom <= 0) {
          addDiag('error', 'At least one edge of the print paper does not extend past the bevel opening.');
        } else {
          var minOverlapMm = Math.min(toMm(holdLeft), toMm(holdRight), toMm(holdTop), toMm(holdBottom));
          if (overlap > 0 && toMm(overlap) < 2.9) {
            addDiag('warn', 'Overlap (' + formatValue(toMm(overlap), unit).short + ') is under ' + (unit === 'in' ? '1/8"' : '3 mm') + '. Prints may slip during seasonal humidity swings.');
          } else if (minOverlapMm < 2.9) {
            addDiag('warn', 'Paper extends less than ' + (unit === 'in' ? '1/8"' : '3 mm') + ' behind the mat on at least one edge.');
          }
        }
      } else {
        // Reveal mode: paper MUST extend past the reveal cutout on all 4 sides
        if (paperLeft > left + 1e-4 || paperRight > right + 1e-4 || paperTop > top + 1e-4 || paperBottom > bottom + 1e-4) {
          addDiag('error', 'Reveal opening extends past the paper edge — you will see backing board gap inside the window.');
        }
        var minRevealHoldMm = Math.min(toMm(holdLeft), toMm(holdRight), toMm(holdTop), toMm(holdBottom));
        if (minRevealHoldMm >= 0 && minRevealHoldMm < 3) {
          addDiag('warn', 'Less than ' + (unit === 'in' ? '1/8"' : '3 mm') + ' of paper margin remains behind the bevel on one side — tight for archival hinging.');
        }
      }
    }

    var minPaperEdge = Math.min(paperLeft, paperRight, paperTop, paperBottom);
    var minPaperEdgeMm = toMm(minPaperEdge);
    if (minPaperEdge < -1e-4) {
      addDiag('warn', 'Print paper extends beyond the outer mat blank (up to ' + formatValue(Math.abs(minPaperEdgeMm), unit).short + '). Trim paper or use a larger frame.');
    } else if (rabbet > 0 && minPaperEdgeMm < toMm(rabbet) - 0.1) {
      addDiag('warn', 'Paper edge reaches under the ' + formatValue(toMm(rabbet), unit).short + ' frame rabbet lip. Check Paper X-Ray overlay.');
    }

    var minVisBorderMm = Math.min(toMm(visTop), toMm(visBottom), toMm(visLeft), toMm(visRight));
    if (winW > 0 && winH > 0 && winW < outerW && winH < outerH && minVisBorderMm < 38) {
      if (minVisBorderMm <= 0) {
        addDiag('error', 'Frame rabbet covers the entire mat border on at least one side.');
      } else {
        addDiag('warn', 'Visible border inside rabbet is narrow (' + formatValue(minVisBorderMm, unit).short + '). Galleries typically keep at least ' + (unit === 'in' ? '1 1/2"' : '38 mm') + '.');
      }
    }

    if (balanceMode !== 'custom' && Math.abs(left - right) > 1e-4 && snapEnabled) {
      var stepLabel = unit === 'in' ? '1/16"' : '1 mm';
      addDiag('info', 'Left and Right differ by ' + stepLabel + ' due to odd rounding remainder. Nudge image/window width by ' + stepLabel + ' for identical sides.');
    }

    if (balanceMode === 'optical' && snapEnabled) {
      var req = clamp(snapU(toU(state.bottomWeight)), 0, maxPosRemY);
      if (toU(state.bottomWeight) > maxPosRemY + 1e-4 && maxPosRemY >= 0) {
        addDiag('info', 'Bottom weight clamped to available vertical margin (' + formatValue(toMm(maxPosRemY), unit).short + ').');
      } else if (req > 0 && Math.abs(appliedBottomWeight - req) > step + 1e-4) {
        addDiag('info', 'Bottom weight adjusted slightly to keep exact ' + stepLabelOr(unit) + ' grid alignment.');
      }
    }

    if (!hasError && !hasWarn) {
      var rabbetClearMm = Math.max(0, minPaperEdgeMm - toMm(rabbet));
      addDiag('ok', 'Clear fit: paper sits safely behind the mat and clears the frame rabbet by ' + formatValue(rabbetClearMm, unit).short + '.');
    }

    var status = hasError ? 'error' : (hasWarn ? 'warn' : 'ok');

    // Suggested gallery default bottom weight: ~12-18% of available vertical border, rounded to snap step
    var suggestedWeightMm = toMm(snapU(clamp(remY * 0.14, 0, maxPosRemY)));
    if (unit === 'in') {
      suggestedWeightMm = clamp(Math.round((remY * 0.14) * 4) / 4, 0, maxPosRemY) * MM_PER_IN;
    } else {
      suggestedWeightMm = clamp(Math.round((remY * 0.14) / 2) * 2, 0, maxPosRemY);
    }

    // Smart starting mat position solver for off-center (or tight) prints
    var sugWeightU = toU(suggestedWeightMm);
    var idealTopU = (remY - sugWeightU) / 2;
    var idealLeftU = remX / 2;

    function feasibleBounds(clearance) {
      var minT = Math.max(0, imgPaperTop - imgOffsetY + clearance);
      var maxT = Math.min(maxPosRemY, outerH - paperH + imgPaperTop - imgOffsetY - clearance);
      var minL = Math.max(0, imgPaperLeft - imgOffsetX + clearance);
      var maxL = Math.min(maxPosRemX, outerW - paperW + imgPaperLeft - imgOffsetX - clearance);
      return {
        minT: roundTo(minT, 4),
        maxT: roundTo(maxT, 4),
        minL: roundTo(minL, 4),
        maxL: roundTo(maxL, 4),
        ok: (minT <= maxT + 1e-4) && (minL <= maxL + 1e-4)
      };
    }

    var fbRabbet = feasibleBounds(rabbet);
    var fbZero = feasibleBounds(0);
    var fbUse = fbRabbet.ok ? fbRabbet : fbZero;
    var canFitUncut = fbZero.ok;
    var clearsRabbet = fbRabbet.ok;

    var recTopU = clamp(idealTopU, 0, maxPosRemY);
    var recLeftU = clamp(idealLeftU, 0, maxPosRemX);
    if (fbUse.ok) {
      recTopU = snapU(clamp(idealTopU, fbUse.minT, fbUse.maxT));
      recTopU = clamp(recTopU, fbUse.minT, fbUse.maxT);
      recLeftU = snapU(clamp(idealLeftU, fbUse.minL, fbUse.maxL));
      recLeftU = clamp(recLeftU, fbUse.minL, fbUse.maxL);
    } else {
      // Clamp toward keeping paper as centered as possible within the mat blank
      recTopU = snapU(clamp((fbZero.minT + fbZero.maxT) / 2, 0, maxPosRemY));
      recLeftU = snapU(clamp((fbZero.minL + fbZero.maxL) / 2, 0, maxPosRemX));
    }

    var recBotU = roundTo(remY - recTopU, 4);
    var recWeightU = Math.max(0, roundTo(recBotU - recTopU, 4));
    var hCenteredOk = fbUse.ok ? (idealLeftU >= fbUse.minL - 1e-4 && idealLeftU <= fbUse.maxL + 1e-4) : true;
    var needsHorizontalShift = !hCenteredOk;
    var needsVerticalShift = Math.abs(recTopU - top) > step * 0.5;
    var suggestedPosition = {
      canFitUncut: canFitUncut,
      clearsRabbet: clearsRabbet,
      topMm: toMm(recTopU),
      leftMm: toMm(recLeftU),
      bottomWeightMm: toMm(recWeightU),
      needsHorizontalShift: needsHorizontalShift,
      needsVerticalShift: needsVerticalShift,
      trimNote: canFitUncut
        ? (clearsRabbet
            ? (needsHorizontalShift
                ? 'Shift window to keep uncut paper clear of frame rabbet.'
                : 'Adjust vertical balance so uncut paper clears frame rabbet.')
            : 'Fits inside mat blank, though paper edge reaches behind frame rabbet.')
        : 'Paper is too wide/tall for this frame without trimming excess paper margin.'
    };

    return {
      unit: unit,
      snap: snapEnabled,
      stepU: step,
      factor: factor,
      mountStyle: mountStyle,
      balanceMode: balanceMode,
      imgPosMode: imgPosMode,
      status: status,
      diagnostics: diagnostics,
      suggestedPosition: suggestedPosition,

      // Values in active display unit (exact closed-loop)
      u: {
        frameW: frameW,
        frameH: frameH,
        fitTrim: 0,
        outerW: outerW,
        outerH: outerH,
        paperW: paperW,
        paperH: paperH,
        imageW: imageW,
        imageH: imageH,
        rabbet: rabbet,
        winW: winW,
        winH: winH,
        top: top,
        bottom: bottom,
        left: left,
        right: right,
        backTop: backTop,
        backBottom: backBottom,
        backLeft: backLeft,
        backRight: backRight,
        visTop: visTop,
        visBottom: visBottom,
        visLeft: visLeft,
        visRight: visRight,
        imgOffsetX: imgOffsetX,
        imgOffsetY: imgOffsetY,
        imgPaperLeft: imgPaperLeft,
        imgPaperTop: imgPaperTop,
        imgPaperRight: imgPaperRight,
        imgPaperBottom: imgPaperBottom,
        paperLeft: paperLeft,
        paperTop: paperTop,
        paperRight: paperRight,
        paperBottom: paperBottom,
        holdLeft: holdLeft,
        holdRight: holdRight,
        holdTop: holdTop,
        holdBottom: holdBottom,
        maxBottomWeight: maxPosRemY,
        maxCustomLeft: maxPosRemX,
        maxCustomTop: maxPosRemY,
        bottomWeightActual: appliedBottomWeight
      },

      // Canonical mm values (for rendering & alternate-unit formatting)
      mm: {
        frameW: toMm(frameW),
        frameH: toMm(frameH),
        fitTrim: 0,
        outerW: toMm(outerW),
        outerH: toMm(outerH),
        paperW: toMm(paperW),
        paperH: toMm(paperH),
        imageW: toMm(imageW),
        imageH: toMm(imageH),
        rabbet: toMm(rabbet),
        winW: toMm(winW),
        winH: toMm(winH),
        top: toMm(top),
        bottom: toMm(bottom),
        left: toMm(left),
        right: toMm(right),
        backTop: toMm(backTop),
        backBottom: toMm(backBottom),
        backLeft: toMm(backLeft),
        backRight: toMm(backRight),
        visTop: toMm(visTop),
        visBottom: toMm(visBottom),
        visLeft: toMm(visLeft),
        visRight: toMm(visRight),
        imgOffsetX: toMm(imgOffsetX),
        imgOffsetY: toMm(imgOffsetY),
        imgPaperLeft: toMm(imgPaperLeft),
        imgPaperTop: toMm(imgPaperTop),
        imgPaperRight: toMm(imgPaperRight),
        imgPaperBottom: toMm(imgPaperBottom),
        paperLeft: toMm(paperLeft),
        paperTop: toMm(paperTop),
        paperRight: toMm(paperRight),
        paperBottom: toMm(paperBottom),
        holdLeft: toMm(holdLeft),
        holdRight: toMm(holdRight),
        holdTop: toMm(holdTop),
        holdBottom: toMm(holdBottom),
        suggestedWeight: suggestedWeightMm
      },

      // Flags
      sidesDiffer: !isAlmostEqual(left, right, 1e-4),
      paperOverflowsOuter: minPaperEdge < -1e-4,
      paperInRabbet: minPaperEdge >= -1e-4 && minPaperEdgeMm < toMm(rabbet) - 0.1,
      windowInvalid: winW <= 0 || winH <= 0 || winW >= outerW || winH >= outerH
    };
  }

  function stepLabelOr(unit) {
    return unit === 'in' ? '1/16"' : '1 mm';
  }

  var api = {
    MM_PER_IN: MM_PER_IN,
    PAPER_PRESETS: PAPER_PRESETS,
    FRAME_PRESETS: FRAME_PRESETS,
    MAT_COLORS: MAT_COLORS,
    FRAME_STYLES: FRAME_STYLES,
    SCALE_REFS: SCALE_REFS,
    MONITOR_PRESETS: MONITOR_PRESETS,
    SCENARIO_PRESETS: SCENARIO_PRESETS,
    createDefaultState: createDefaultState,
    gcd: gcd,
    roundTo: roundTo,
    clamp: clamp,
    formatInchesFraction: formatInchesFraction,
    formatValue: formatValue,
    snapUnitValue: snapUnitValue,
    getFitTrimInUnit: getFitTrimInUnit,
    getPresetById: getPresetById,
    matchPresetId: matchPresetId,
    calculateMat: calculateMat
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.MatDesignerMath = api;
  }
})(typeof window !== 'undefined' ? window : null);
