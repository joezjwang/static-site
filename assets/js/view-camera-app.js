/* Main Controller for the Large Format View Camera Simulator */
(function (global) {
  'use strict';

  var MOVEMENT_KEYS = [
    'frontRise', 'frontShift', 'frontTilt', 'frontSwing',
    'rearRise',  'rearShift',  'rearTilt',  'rearSwing',
    'basePitch', 'baseYaw',    'tripodX'
  ];

  var DEGREE_KEYS = {
    frontTilt: true, frontSwing: true,
    rearTilt: true,  rearSwing: true,
    basePitch: true, baseYaw: true
  };

  var STEP_HALF_KEYS = {
    frontRise: true, frontShift: true,
    rearRise: true,  rearShift: true
  };

  function snapToStep(key, val) {
    if (key === 'tripodX') return Math.round(val * 100) / 100;
    if (STEP_HALF_KEYS[key]) return Math.round(val * 2) / 2;
    return Math.round(val * 10) / 10;
  }

  function flipCornerName(name) {
    return name
      .replace('Top', '__BOT__')
      .replace('Bottom', 'Top')
      .replace('__BOT__', 'Bottom')
      .replace('Left', '__R__')
      .replace('Right', 'Left')
      .replace('__R__', 'Right');
  }

  function formatVal(key, val) {
    if (key === 'tripodX') {
      var mSign = val > 0.004 ? '+' : '';
      return mSign + val.toFixed(2) + ' m';
    }
    var sign = val > 0.04 ? '+' : '';
    var text = sign + val.toFixed(1);
    return DEGREE_KEYS[key] ? (text + '\u00B0') : (text + ' mm');
  }

  function buildInsightMessage(state, optics, scene, options) {
    var t = optics.telemetry;
    var msgs = [];
    var isInverted = !!(options && options.invertGroundGlass);

    if (t.clippedCorners.length > 0) {
      var cornerNames = isInverted ? t.clippedCorners.map(flipCornerName) : t.clippedCorners;
      msgs.push(
        'Vignetting at ' + cornerNames.join(', ') +
        ' corner' + (cornerNames.length > 1 ? 's' : '') +
        (isInverted ? ' (ground glass): ' : ' (print): ') +
        'the film plane extends past the lens\u2019s \u00D8 230 mm image circle. Try reducing shift/rise or tilting/swinging the lens slightly toward the offset.'
      );
    }

    var pitchAbs = Math.abs(t.filmWorldPitchDeg);
    var yawAbs = Math.abs(t.filmWorldYawDeg);
    var rollAbs = Math.abs(t.filmWorldRollDeg);
    var frontTilted = Math.abs(state.frontTilt) >= 1.0 || Math.abs(state.frontSwing) >= 1.0;
    var rearTilted = Math.abs(state.rearTilt) >= 1.0 || Math.abs(state.rearSwing) >= 1.0;
    var shifted = Math.abs(state.frontRise) >= 1.0 || Math.abs(state.frontShift) >= 1.0 ||
                  Math.abs(state.rearRise) >= 1.0 || Math.abs(state.rearShift) >= 1.0;

    if (pitchAbs < 0.35 && rollAbs < 0.35 && Math.abs(state.basePitch) >= 2.0 && Math.abs(state.rearTilt) >= 2.0) {
      msgs.push(
        'Rear tilt (' + formatVal('rearTilt', state.rearTilt) +
        ') cancels tripod pitch (' + formatVal('basePitch', state.basePitch) +
        '): the film plane is plumb vertical again, restoring parallel architectural verticals.'
      );
    } else if (yawAbs < 0.35 && rollAbs < 0.35 && Math.abs(state.baseYaw) >= 2.0 && Math.abs(state.rearSwing) >= 2.0) {
      msgs.push(
        'Rear swing (' + formatVal('rearSwing', state.rearSwing) +
        ') cancels tripod pan (' + formatVal('baseYaw', state.baseYaw) +
        '): the film back is parallel to the wall again, eliminating horizontal keystoning.'
      );
    } else if (rollAbs >= 0.5) {
      msgs.push(
        'Compound 3D film roll (' + (t.filmWorldRollDeg > 0 ? '+' : '') + t.filmWorldRollDeg.toFixed(1) +
        '\u00B0): combining tripod pitch, yaw, and rear swing introduces non-commuting roll around the film normal so verticals lean sideways.'
      );
    } else if (pitchAbs >= 1.5) {
      var pitchDir = t.filmWorldPitchDeg > 0 ? 'BACK' : 'FWD';
      if (Math.abs(state.basePitch) < 0.5 && Math.abs(state.rearTilt) >= 2.0) {
        msgs.push(
          'Rear Tilt tilts the film plane ' + pitchAbs.toFixed(1) + '\u00B0 ' + pitchDir +
          ', deliberately shifting perspective: ' +
          (t.filmWorldPitchDeg > 0
            ? 'the bottom of the film moves farther from the lens, looming the foreground larger while verticals converge upward.'
            : 'the top of the film moves farther from the lens, tapering verticals downward.')
        );
      } else {
        msgs.push(
          'Film plane is tilted ' + pitchAbs.toFixed(1) + '\u00B0 ' + pitchDir +
          ' from vertical, causing vertical lines to ' +
          (t.filmWorldPitchDeg > 0 ? 'converge upward (keystoning).' : 'taper downward.') +
          ' Apply Rear Tilt or level the tripod and use Front Rise/Fall to keep verticals parallel.'
        );
      }
    } else if (Math.abs(state.rearSwing) >= 1.0) {
      msgs.push(
        'Rear Swing (' + formatVal('rearSwing', state.rearSwing) +
        ') rotates the film plane horizontally, altering perspective convergence and magnification across left vs. right.'
      );
    } else if (yawAbs >= 2.0) {
      msgs.push(
        'Film plane is angled ' + (t.filmWorldYawDeg > 0 ? '+' : '') + t.filmWorldYawDeg.toFixed(1) +
        '\u00B0 horizontally relative to front-facing walls, introducing horizontal keystoning. Zero camera yaw and use Horizontal Shift, or apply Rear Swing to bring the film plane back parallel.'
      );
    } else if (frontTilted && !rearTilted) {
      msgs.push(
        'Front standard tilt/swing pivots the lens around its nodal point: perspective geometry stays unchanged while the image circle shifts and the Scheimpflug focus plane rotates' +
        ((options && options.showScheimpflug) ? '.' : ' (toggle \u201CFocus Wedge\u201D to view it in 3D).')
      );
    } else if (shifted) {
      if (scene.id === 'gallery') {
        var lensX = optics.lensWorldPos[0];
        var camOutside = Math.abs(lensX) > 0.28;
        var centeringShift = (state.tripodX !== 0) &&
                             (Math.sign(state.frontShift) === -Math.sign(state.tripodX)) &&
                             (Math.abs(state.frontShift) >= 10);
        if (camOutside) {
          msgs.push(
            'The lens (' + (lensX > 0 ? '+' : '') + lensX.toFixed(2) +
            ' m) is outside the mirror\u2019s \u00B10.24 m span, so the camera disappears from the reflection' +
            (centeringShift ? ' while Front Shift centers the mirror with zero horizontal keystoning.' : '.')
          );
        } else if (Math.abs(state.frontShift) >= 10 || Math.abs(state.frontRise) >= 10) {
          msgs.push(
            'Compare the mirror with the framed paintings beside it: moving the lens physically shifts your vantage point in 3D space, sweeping the reflected room, floor lamp, and ceiling pendant across the mirror while the flat paintings stay glued to their frames.'
          );
        } else if (Math.abs(state.rearShift) >= 10 || Math.abs(state.rearRise) >= 10) {
          msgs.push(
            'Rear Shift / Rise moves only the film plane while the lens optical center stays stationary: it simply crops a different part of the lens\u2019s image circle, so the reflected angles never change and the lamp/pendant stay locked to the mirror edge.'
          );
        } else {
          msgs.push(
            'Standards remain parallel and vertical: rise, fall, and shift reframe inside the image circle without introducing keystoning.'
          );
        }
      } else if (scene.id === 'tabletop') {
        if (Math.abs(state.frontShift - state.rearShift) < 0.5 && Math.abs(state.frontShift) >= 8) {
          msgs.push(
            'Parallel shift moves both lens and film standards together (' + formatVal('frontShift', state.frontShift) +
            '), translating the camera laterally with zero vignetting and real close-range parallax.'
          );
        } else if (Math.abs(state.frontShift) >= 8 || Math.abs(state.frontRise) >= 8) {
          msgs.push(
            'Translating the lens shifts framing without tilting the film plane\u2014verticals stay parallel. Notice how Front Shift shifts foreground/background parallax at close range, whereas Rear Shift keeps the lens stationary.'
          );
        } else if (Math.abs(state.rearShift) >= 8 || Math.abs(state.rearRise) >= 8) {
          msgs.push(
            'Rear Rise/Fall/Shift moves only the film back opposite to a front movement, reframing with zero parallax change because the lens nodal point stays fixed.'
          );
        } else {
          msgs.push(
            'Standards remain parallel and vertical: rise, fall, and shift reframe inside the image circle without introducing keystoning.'
          );
        }
      } else if (Math.abs(state.rearRise) >= 10 && Math.abs(state.frontRise) < 1) {
        msgs.push(
          'Rear ' + (state.rearRise < 0 ? 'Fall' : 'Rise') + ' (' + formatVal('rearRise', state.rearRise) +
          ') moves the film back opposite to a front lens shift because the projected image is inverted\u2014reframing ' +
          (state.rearRise < 0 ? 'higher' : 'lower') + ' with zero parallax change and true verticals.'
        );
      } else {
        msgs.push(
          'Standards remain parallel and vertical: rise, fall, and shift reframe inside the image circle without introducing keystoning.'
        );
      }
    } else if (scene.id === 'gallery' && Math.abs(state.tripodX) > 0.05) {
      var lx2 = optics.lensWorldPos[0];
      msgs.push(
        Math.abs(lx2) > 0.28
          ? 'Tripod moved outside the mirror\u2019s \u00B10.24 m reflection span\u2014the camera has vanished from the mirror. Now apply Front Shift toward center to frame the mirror without keystoning.'
          : 'Sliding the tripod shifts the camera\u2019s own reflection across the mirror glass (and sweeps reflected room objects across the mirror edges).'
      );
    }

    if (options && options.showScheimpflug) {
      var sc = optics.scheimpflug;
      var fStr = sc.fStop % 1 === 0 ? String(sc.fStop) : sc.fStop.toFixed(1);
      if (sc.isVirtualOnly) {
        msgs.push(
          'Focus Wedge (f/' + fStr + '): fixed bellows spacing (fz) is shorter than the 150 mm focal length under combined tilt/rise, placing focus beyond infinity (no real focus plane in front of the lens).'
        );
      } else if (sc.isParallel) {
        var farTxt = isFinite(sc.dofFarM) ? (sc.dofFarM.toFixed(2) + ' m') : '\u221E';
        msgs.push(
          'Focus Wedge (f/' + fStr + ', CoC 0.10 mm): standards are parallel, forming a flat slab spanning ' +
          sc.dofNearM.toFixed(2) + ' m\u2013' + farTxt + ' around ' + sc.focusDistanceM.toFixed(2) + ' m.'
        );
      } else if (sc.valid) {
        msgs.push(
          'Scheimpflug focus plane tilted ' + sc.angleToFilmDeg.toFixed(1) + '\u00B0 to the film plane with a ' +
          sc.wedgeTotalAngleDeg.toFixed(1) + '\u00B0 depth-of-field wedge (f/' + fStr +
          ', teal zone): narrowest at the hinge line and widening with distance.'
        );
      }
    }

    if (msgs.length === 0) {
      msgs.push(
        'Both standards are parallel and plumb vertical (0.0\u00B0). Vertical and horizontal planes parallel to the film remain distortion-free.'
      );
    }
    return msgs.join(' ');
  }

  function init() {
    var root = document.getElementById('view-camera-app');
    if (!root) return;

    var glCanvas = document.getElementById('vc-gl-canvas');
    var hudCanvas = document.getElementById('vc-hud-canvas');
    var sideCanvas = document.getElementById('vc-side-canvas');
    var topCanvas = document.getElementById('vc-top-canvas');
    var circleCanvas = document.getElementById('vc-circle-canvas');
    var viewportFrame = document.getElementById('vc-viewport-frame');
    var webglError = document.getElementById('vc-webgl-error');
    var sceneDescEl = document.getElementById('vc-scene-desc');
    var presetsBar = document.getElementById('vc-presets-bar');
    var insightEl = document.getElementById('vc-insight-text');

    var badgeFormat = document.getElementById('vc-badge-format');
    var badgePlumb = document.getElementById('vc-badge-plumb');
    var badgeFocus = document.getElementById('vc-badge-focus');
    var badgeCoverage = document.getElementById('vc-badge-coverage');

    var optGrid = document.getElementById('vc-opt-grid');
    var optVignette = document.getElementById('vc-opt-vignette');
    var optScheimpflug = document.getElementById('vc-opt-scheimpflug');
    var optInvert = document.getElementById('vc-opt-invert');
    var optPortrait = document.getElementById('vc-opt-portrait');
    var tripodXRow = document.getElementById('vc-tripod-x-row');

    var renderer;
    try {
      renderer = new global.ViewCameraRenderer(glCanvas);
    } catch (e) {
      if (webglError) webglError.hidden = false;
      return;
    }

    var scenes = global.ViewCameraScenes.createAll();
    var currentSceneId = 'cathedral';

    var state = {
      frontRise: 0, frontShift: 0, frontTilt: 0, frontSwing: 0,
      rearRise: 0,  rearShift: 0,  rearTilt: 0,  rearSwing: 0,
      basePitch: 0, baseYaw: 0,    tripodX: 0,
      portrait: false,
      invertGroundGlass: false
    };

    var options = {
      showGrid: true,
      enableVignette: true,
      showScheimpflug: false,
      invertGroundGlass: !optInvert.checked,
      portrait: false
    };

    // Map slider inputs & outputs
    var sliders = {};
    var outputs = {};
    var sliderNodes = root.querySelectorAll('input[type="range"][data-key]');
    for (var i = 0; i < sliderNodes.length; i++) {
      var input = sliderNodes[i];
      var key = input.getAttribute('data-key');
      sliders[key] = input;
      outputs[key] = document.getElementById(input.id + '-val');
    }

    var animHandle = 0;
    var focusAutoEnabled = false;

    function cancelAnimation() {
      if (animHandle) {
        cancelAnimationFrame(animHandle);
        animHandle = 0;
      }
    }

    function syncSlidersUI() {
      for (var i = 0; i < MOVEMENT_KEYS.length; i++) {
        var k = MOVEMENT_KEYS[i];
        var v = state[k];
        if (sliders[k]) sliders[k].value = String(v);
        if (outputs[k]) {
          var out = outputs[k];
          out.textContent = formatVal(k, v);
          var zeroEps = k === 'tripodX' ? 0.005 : 0.05;
          if (Math.abs(v) < zeroEps) {
            out.classList.add('is-zero');
            out.setAttribute('tabindex', '-1');
            out.removeAttribute('role');
            out.removeAttribute('aria-label');
            out.removeAttribute('title');
          } else {
            out.classList.remove('is-zero');
            out.setAttribute('tabindex', '0');
            out.setAttribute('role', 'button');
            var labelEl = root.querySelector('label[for="' + sliders[k].id + '"]');
            out.setAttribute('aria-label', 'Reset ' + (labelEl ? labelEl.textContent : k) + ' to zero');
            out.setAttribute('title', 'Tap to zero');
          }
        }
      }
    }

    function clearActivePreset() {
      var btns = presetsBar.querySelectorAll('.vc-preset-btn');
      for (var i = 0; i < btns.length; i++) {
        btns[i].classList.remove('is-active');
        btns[i].setAttribute('aria-pressed', 'false');
      }
    }

    function resizeViewfinder() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var rect = viewportFrame.getBoundingClientRect();
      var w = Math.max(Math.round(rect.width * dpr), 320);
      var h = Math.max(Math.round(rect.height * dpr), 256);
      renderer.resize(w, h);
    }

    function renderAll() {
      var scene = scenes[currentSceneId];
      state.portrait = options.portrait;
      state.invertGroundGlass = options.invertGroundGlass;

      var optics = global.ViewCameraOptics.compute(state, scene.camera);
      renderer.render(optics, options);
      global.ViewCameraDiagrams.drawHud(hudCanvas, optics, options);
      global.ViewCameraDiagrams.drawSide(sideCanvas, state, optics);
      global.ViewCameraDiagrams.drawTop(topCanvas, state, optics);
      global.ViewCameraDiagrams.drawCoverage(circleCanvas, optics, options);

      // Telemetry badges
      badgeFormat.textContent = options.portrait ? '4\u00D75 PORTRAIT' : '4\u00D75 LANDSCAPE';

      var plumbDeg = optics.telemetry.filmWorldPitchDeg;
      var plumbAbs = Math.abs(plumbDeg);
      var rollDeg = optics.telemetry.filmWorldRollDeg;
      var rollAbs = Math.abs(rollDeg);
      if (plumbAbs < 0.25 && rollAbs < 0.25) {
        badgePlumb.textContent = 'FILM PLUMB: VERTICAL';
        badgePlumb.className = 'vc-hud-badge is-good';
      } else if (rollAbs >= 0.25 && plumbAbs < 0.5) {
        badgePlumb.textContent = 'FILM ROLL: ' + (rollDeg > 0 ? '+' : '') + rollDeg.toFixed(1) + '\u00B0';
        badgePlumb.className = 'vc-hud-badge is-warn';
      } else {
        badgePlumb.textContent = 'FILM: ' + plumbAbs.toFixed(1) + '\u00B0 ' + (plumbDeg > 0 ? 'BACK' : 'FWD') + (rollAbs >= 0.5 ? ' \u00B7 ROLL' : '');
        badgePlumb.className = 'vc-hud-badge is-warn';
      }

      if (badgeFocus) {
        if (options.showScheimpflug) {
          var scInfo = optics.scheimpflug;
          var fBadgeStr = scInfo.fStop % 1 === 0 ? String(scInfo.fStop) : scInfo.fStop.toFixed(1);
          badgeFocus.hidden = false;
          badgeFocus.textContent = scInfo.isVirtualOnly
            ? ('WEDGE f/' + fBadgeStr + ': BEYOND \u221E')
            : ('WEDGE f/' + fBadgeStr + ': ' + scInfo.angleToFilmDeg.toFixed(1) + '\u00B0');
        } else {
          badgeFocus.hidden = true;
        }
      }

      var clippedCount = optics.telemetry.clippedCorners.length;
      if (clippedCount > 0) {
        badgeCoverage.textContent = 'VIGNETTING (' + clippedCount + ' CORNER' + (clippedCount > 1 ? 'S' : '') + ')';
        badgeCoverage.className = 'vc-hud-badge is-alert';
      } else if (optics.telemetry.maxCoverageRatio > 0.88) {
        badgeCoverage.textContent = 'COVERAGE: NEAR EDGE';
        badgeCoverage.className = 'vc-hud-badge is-warn';
      } else {
        badgeCoverage.textContent = 'COVERAGE: OK';
        badgeCoverage.className = 'vc-hud-badge is-good';
      }

      // Mobile tab activity dots (indicate which standard has non-zero movements)
      var frontActive = Math.abs(state.frontRise) > 0.05 || Math.abs(state.frontShift) > 0.05 || Math.abs(state.frontTilt) > 0.05 || Math.abs(state.frontSwing) > 0.05;
      var rearActive = Math.abs(state.rearRise) > 0.05 || Math.abs(state.rearShift) > 0.05 || Math.abs(state.rearTilt) > 0.05 || Math.abs(state.rearSwing) > 0.05;
      var tripodActive = Math.abs(state.basePitch) > 0.05 || Math.abs(state.baseYaw) > 0.05 || Math.abs(state.tripodX) > 0.005;
      var tabFront = root.querySelector('[data-mobile-target="front"]');
      var tabRear = root.querySelector('[data-mobile-target="rear"]');
      var tabTripod = root.querySelector('[data-mobile-target="tripod"]');
      if (tabFront) tabFront.classList.toggle('has-offset', frontActive);
      if (tabRear) tabRear.classList.toggle('has-offset', rearActive);
      if (tabTripod) tabTripod.classList.toggle('has-offset', tripodActive);

      insightEl.textContent = buildInsightMessage(state, optics, scene, options);
    }

    function animateToValues(targetValues) {
      cancelAnimation();
      var startValues = {};
      for (var i = 0; i < MOVEMENT_KEYS.length; i++) {
        var k = MOVEMENT_KEYS[i];
        startValues[k] = state[k];
      }
      var duration = 320;
      var startTime = performance.now();

      function step(now) {
        var t = Math.min((now - startTime) / duration, 1);
        // Smooth cubic ease-out
        var ease = 1 - Math.pow(1 - t, 3);
        for (var j = 0; j < MOVEMENT_KEYS.length; j++) {
          var key = MOVEMENT_KEYS[j];
          var target = targetValues[key] !== undefined ? targetValues[key] : 0;
          var val = startValues[key] + (target - startValues[key]) * ease;
          state[key] = t >= 1 ? target : snapToStep(key, val);
        }
        syncSlidersUI();
        renderAll();
        if (t < 1) {
          animHandle = requestAnimationFrame(step);
        } else {
          animHandle = 0;
        }
      }
      animHandle = requestAnimationFrame(step);
    }

    function renderPresets(scene) {
      presetsBar.innerHTML = '';
      for (var i = 0; i < scene.presets.length; i++) {
        (function (preset, idx) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'vc-preset-btn' + (idx === 0 ? ' is-active' : '');
          btn.setAttribute('aria-pressed', idx === 0 ? 'true' : 'false');
          btn.textContent = preset.label;
          btn.addEventListener('click', function () {
            clearActivePreset();
            btn.classList.add('is-active');
            btn.setAttribute('aria-pressed', 'true');
            if (preset.enableFocusPlane) {
              options.showScheimpflug = true;
              optScheimpflug.checked = true;
              focusAutoEnabled = true;
            } else if (focusAutoEnabled) {
              options.showScheimpflug = false;
              optScheimpflug.checked = false;
              focusAutoEnabled = false;
            }
            animateToValues(preset.values);
          });
          presetsBar.appendChild(btn);
        })(scene.presets[i], i);
      }
    }

    function loadScene(sceneId) {
      cancelAnimation();
      currentSceneId = sceneId;
      var scene = scenes[sceneId];
      renderer.uploadScene(scene);
      sceneDescEl.textContent = scene.description;
      if (tripodXRow) {
        tripodXRow.hidden = !scene.showTripodSlide;
      }

      // Update tab buttons
      var tabBtns = root.querySelectorAll('.vc-scene-btn');
      for (var i = 0; i < tabBtns.length; i++) {
        var b = tabBtns[i];
        var active = b.getAttribute('data-scene') === sceneId;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      }

      // Reset all movements & auto-enabled Focus Wedge cleanly on scene change
      for (var j = 0; j < MOVEMENT_KEYS.length; j++) {
        state[MOVEMENT_KEYS[j]] = 0;
      }
      options.showScheimpflug = false;
      optScheimpflug.checked = false;
      focusAutoEnabled = false;
      renderPresets(scene);
      syncSlidersUI();
      resizeViewfinder();
      renderAll();
    }

    // Bind sliders, double-click-to-zero, and tap-on-readout-to-zero (mobile friendly)
    for (var sIdx = 0; sIdx < MOVEMENT_KEYS.length; sIdx++) {
      (function (key) {
        var el = sliders[key];
        var out = outputs[key];
        if (!el) return;
        function zeroThis() {
          if (Math.abs(state[key]) < (key === 'tripodX' ? 0.005 : 0.05)) return;
          cancelAnimation();
          clearActivePreset();
          state[key] = 0;
          syncSlidersUI();
          renderAll();
        }
        el.addEventListener('input', function () {
          cancelAnimation();
          clearActivePreset();
          state[key] = parseFloat(el.value) || 0;
          syncSlidersUI();
          renderAll();
        });
        el.addEventListener('dblclick', zeroThis);
        if (out) {
          out.addEventListener('click', zeroThis);
          out.addEventListener('keydown', function (ev) {
            if (ev.key === 'Enter' || ev.key === ' ') {
              ev.preventDefault();
              zeroThis();
            }
          });
        }
      })(MOVEMENT_KEYS[sIdx]);
    }

    // Bind Mobile Control Panel Tabs (Front | Rear | Tripod | Diagrams)
    var mobileTabs = root.querySelectorAll('.vc-mobile-tab');
    for (var mIdx = 0; mIdx < mobileTabs.length; mIdx++) {
      mobileTabs[mIdx].addEventListener('click', function () {
        var target = this.getAttribute('data-mobile-target');
        if (!target) return;
        root.setAttribute('data-mobile-tab', target);
        for (var k = 0; k < mobileTabs.length; k++) {
          var isAct = mobileTabs[k] === this;
          mobileTabs[k].classList.toggle('is-active', isAct);
          mobileTabs[k].setAttribute('aria-selected', isAct ? 'true' : 'false');
        }
        if (target === 'diagrams') {
          requestAnimationFrame(function () {
            renderAll();
          });
        }
      });
    }

    // Bind Zero / Reset buttons
    document.getElementById('vc-zero-front').addEventListener('click', function () {
      clearActivePreset();
      var target = {};
      for (var i = 0; i < MOVEMENT_KEYS.length; i++) target[MOVEMENT_KEYS[i]] = snapToStep(MOVEMENT_KEYS[i], state[MOVEMENT_KEYS[i]]);
      target.frontRise = 0; target.frontShift = 0; target.frontTilt = 0; target.frontSwing = 0;
      animateToValues(target);
    });

    document.getElementById('vc-zero-rear').addEventListener('click', function () {
      clearActivePreset();
      var target = {};
      for (var i = 0; i < MOVEMENT_KEYS.length; i++) target[MOVEMENT_KEYS[i]] = snapToStep(MOVEMENT_KEYS[i], state[MOVEMENT_KEYS[i]]);
      target.rearRise = 0; target.rearShift = 0; target.rearTilt = 0; target.rearSwing = 0;
      animateToValues(target);
    });

    document.getElementById('vc-reset-all').addEventListener('click', function () {
      clearActivePreset();
      var firstPreset = presetsBar.querySelector('.vc-preset-btn');
      if (firstPreset) {
        firstPreset.classList.add('is-active');
        firstPreset.setAttribute('aria-pressed', 'true');
      }
      options.showScheimpflug = false;
      optScheimpflug.checked = false;
      focusAutoEnabled = false;
      animateToValues({
        frontRise: 0, frontShift: 0, frontTilt: 0, frontSwing: 0,
        rearRise: 0,  rearShift: 0,  rearTilt: 0,  rearSwing: 0,
        basePitch: 0, baseYaw: 0,    tripodX: 0
      });
    });

    // Bind scene switcher tabs
    var sceneTabs = root.querySelectorAll('.vc-scene-btn');
    for (var tIdx = 0; tIdx < sceneTabs.length; tIdx++) {
      sceneTabs[tIdx].addEventListener('click', function () {
        var id = this.getAttribute('data-scene');
        if (id && id !== currentSceneId) {
          loadScene(id);
        }
      });
    }

    // Bind Viewfinder toggles
    optGrid.addEventListener('change', function () {
      options.showGrid = optGrid.checked;
      renderAll();
    });
    optVignette.addEventListener('change', function () {
      options.enableVignette = optVignette.checked;
      renderAll();
    });
    optScheimpflug.addEventListener('change', function () {
      options.showScheimpflug = optScheimpflug.checked;
      focusAutoEnabled = false;
      renderAll();
    });
    optInvert.addEventListener('change', function () {
      options.invertGroundGlass = !optInvert.checked;
      renderAll();
    });
    optPortrait.addEventListener('change', function () {
      options.portrait = optPortrait.checked;
      viewportFrame.classList.toggle('is-portrait', options.portrait);
      resizeViewfinder();
      renderAll();
    });

    // Observe viewfinder box changes (eliminates stale resolution across layout/aspect switches)
    var lastFrameW = 0;
    var lastFrameH = 0;
    if (typeof global.ResizeObserver !== 'undefined') {
      var frameObserver = new global.ResizeObserver(function () {
        var r = viewportFrame.getBoundingClientRect();
        if (r.width > 0 && r.height > 0 && (Math.abs(r.width - lastFrameW) > 0.5 || Math.abs(r.height - lastFrameH) > 0.5)) {
          lastFrameW = r.width;
          lastFrameH = r.height;
          resizeViewfinder();
          renderAll();
        }
      });
      frameObserver.observe(viewportFrame);
    }

    // Handle window resize fallback
    var resizeTimer = 0;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        resizeViewfinder();
        renderAll();
      }, 60);
    });

    // Boot initial scene
    loadScene('cathedral');
  }

  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    init();
  } else {
    document.addEventListener('DOMContentLoaded', init);
  }
})(window);
