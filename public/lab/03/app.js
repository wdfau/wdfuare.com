(function () {
  'use strict';

  var STORAGE_KEY = 'agora-portal-theme';
  var themeBtn = document.getElementById('themeBtn');
  var statusText = document.getElementById('statusText');
  var submitBtn = document.getElementById('submitBtn');
  var accessForm = document.getElementById('accessForm');
  var liveAnnouncer = document.getElementById('liveAnnouncer');

  /* ==========================================================================
     1. Theme State Management (DAY = Coral/Cobalt <-> NIGHT = Deep Nocturnal)
     ========================================================================== */

  function isNightActive() {
    return document.documentElement.getAttribute('data-theme') === 'night';
  }

  var requestBgFrame = null;

  function applyTheme(mode, persist) {
    var isNight = mode === 'night';
    document.documentElement.setAttribute('data-theme', isNight ? 'night' : 'day');
    document.body.setAttribute('data-theme', isNight ? 'night' : 'day');

    if (themeBtn) {
      themeBtn.setAttribute('aria-pressed', isNight ? 'true' : 'false');
      themeBtn.setAttribute('aria-label', isNight ? 'Switch to Day mode' : 'Switch to Night mode');
    }

    targetThemeValue = isNight ? 1.0 : 0.0;
    if (requestBgFrame) {
      requestBgFrame();
    }

    if (persist) {
      try {
        localStorage.setItem(STORAGE_KEY, isNight ? 'night' : 'day');
      } catch (e) {}
    }
  }

  var initialIsNight = isNightActive();
  var currentThemeValue = initialIsNight ? 1.0 : 0.0;
  var targetThemeValue = currentThemeValue;

  applyTheme(initialIsNight ? 'night' : 'day', false);

  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var nextMode = isNightActive() ? 'day' : 'night';
      applyTheme(nextMode, true);
    });
  }

  window.addEventListener('storage', function (event) {
    if (event.key !== STORAGE_KEY) return;
    if (event.newValue === 'night' || event.newValue === 'day') {
      applyTheme(event.newValue, false);
    }
  });

  /* ==========================================================================
     2. Three.js WebGL Fluid Gradient & Film Grain Shader
     u_theme: 0.0 = DAY (Terracotta Coral / Royal Cobalt)
              1.0 = NIGHT (Obsidian Void / Midnight Indigo / Subtle Ember Glow)
     ========================================================================== */

  var VERTEX_SHADER = [
    'varying vec2 vUv;',
    'void main() {',
    '  vUv = uv;',
    '  gl_Position = vec4(position, 1.0);',
    '}'
  ].join('\n');

  var FRAGMENT_SHADER = [
    'precision highp float;',
    '',
    'uniform float u_time;',
    'uniform vec2 u_resolution;',
    'uniform float u_theme;',
    '',
    'varying vec2 vUv;',
    '',
    '/* Ashima 2D Simplex Noise — isotropic, smooth organic flow */',
    'vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }',
    'vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }',
    'vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }',
    '',
    'float snoise(vec2 v) {',
    '  const vec4 C = vec4(',
    '    0.211324865405187,',
    '    0.366025403784439,',
    '   -0.577350269189626,',
    '    0.024390243902439',
    '  );',
    '  vec2 i  = floor(v + dot(v, C.yy));',
    '  vec2 x0 = v - i + dot(i, C.xx);',
    '  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);',
    '  vec4 x12 = x0.xyxy + C.xxzz;',
    '  x12.xy -= i1;',
    '  i = mod289(i);',
    '  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));',
    '  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);',
    '  m = m * m;',
    '  m = m * m;',
    '  vec3 x = 2.0 * fract(p * C.www) - 1.0;',
    '  vec3 h = abs(x) - 0.5;',
    '  vec3 ox = floor(x + 0.5);',
    '  vec3 a0 = x - ox;',
    '  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);',
    '  vec3 g;',
    '  g.x = a0.x * x0.x + h.x * x0.y;',
    '  g.yz = a0.yz * x12.xz + h.yz * x12.yw;',
    '  return 130.0 * dot(m, g);',
    '}',
    '',
    'const mat2 ROT = mat2(0.80, -0.60, 0.60, 0.80);',
    '',
    '/* Ultra-soft 2-octave FBM: preserves velvety atmospheric clouds */',
    'float softFbm(vec2 p) {',
    '  float n1 = snoise(p) * 0.5 + 0.5;',
    '  float n2 = snoise(ROT * p * 1.75 + vec2(9.2, 4.7)) * 0.5 + 0.5;',
    '  return n1 * 0.72 + n2 * 0.28;',
    '}',
    '',
    '/* Artifact-free Dave Hoskins hash for crisp 35mm photographic grain */',
    'float hash12(vec2 p) {',
    '  vec3 p3 = fract(vec3(p.xyx) * 0.1031);',
    '  p3 += dot(p3, p3.yzx + 33.33);',
    '  return fract((p3.x + p3.y) * p3.z);',
    '}',
    '',
    'void main() {',
    '  vec2 uv = gl_FragCoord.xy / u_resolution.xy;',
    '  float aspect = u_resolution.x / max(u_resolution.y, 1.0);',
    '  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);',
    '',
    '  float t = u_time * 0.11;',
    '  vec2 st = p * 0.82 + vec2(0.18, -0.06);',
    '',
    '  /* Gentle two-stage domain warp — fluid sweeping clouds */',
    '  vec2 q = vec2(',
    '    softFbm(st + vec2(t * 0.34, -t * 0.22)),',
    '    softFbm(st + vec2(3.7, 2.1) + vec2(-t * 0.26, t * 0.30))',
    '  );',
    '',
    '  vec2 r = vec2(',
    '    softFbm(st * 1.08 + 0.92 * q + vec2(1.4, 5.8) + vec2(0.18 * t, -0.14 * t)),',
    '    softFbm(st * 1.08 + 0.92 * q + vec2(6.2, 2.9) + vec2(-0.15 * t, 0.20 * t))',
    '  );',
    '',
    '  float flow = softFbm(st * 1.05 + 0.95 * r);',
    '  float plume = snoise(st * 1.15 + 1.15 * r + vec2(t * 0.22, -t * 0.18)) * 0.5 + 0.5;',
    '',
    '  /* Macro diagonal equilibrium: warm left/top-left, cool right/lower-right */',
    '  float macroGrad = (1.0 - uv.x) * 0.62 + uv.y * 0.28;',
    '  float field = macroGrad * 0.64 + flow * 0.52 + (r.y - 0.5) * 0.34;',
    '',
    '  /* Soft sweeping tendril curling across the upper-right cool expanse */',
    '  float upperRightTendril = smoothstep(0.60, 0.88, plume) * smoothstep(0.38, 0.96, uv.y) * smoothstep(0.32, 0.88, uv.x);',
    '  field = clamp(field + upperRightTendril * 0.36, 0.0, 1.0);',
    '',
    '  /* Soft dark shadow trough curling organically near center */',
    '  float centerMask = smoothstep(0.92, 0.08, length((uv - vec2(0.46, 0.52)) * vec2(1.15, 0.95)));',
    '  float shadowWave = smoothstep(0.54, 0.82, softFbm(st * 1.22 - 0.95 * q + vec2(4.4, 1.8)));',
    '  float darkTrough = shadowWave * (0.45 + 0.55 * centerMask);',
    '',
    '  /* DAY Palette (u_theme = 0.0) — original vibrant terracotta coral, dusty plum & royal cobalt */',
    '  vec3 dDeep   = vec3(0.082, 0.095, 0.315);',
    '  vec3 dCobalt = vec3(0.145, 0.172, 0.462);',
    '  vec3 dPlum   = vec3(0.398, 0.186, 0.368);',
    '  vec3 dCoral  = vec3(0.752, 0.348, 0.278);',
    '  vec3 dWarm   = vec3(0.818, 0.402, 0.295);',
    '',
    '  vec3 dayCol = mix(dCobalt, dPlum, smoothstep(0.36, 0.58, field));',
    '  dayCol = mix(dayCol, dCoral, smoothstep(0.54, 0.78, field));',
    '  dayCol = mix(dayCol, dWarm, smoothstep(0.76, 0.96, field) * 0.75);',
    '  dayCol = mix(dayCol, dDeep, darkTrough * 0.58 * (1.0 - smoothstep(0.82, 0.98, field) * 0.65));',
    '',
    '  /* NIGHT Palette (u_theme = 1.0) — deep obsidian void, midnight indigo & smoldering crimson ember */',
    '  vec3 nVoid     = vec3(0.016, 0.018, 0.036);',
    '  vec3 nMidnight = vec3(0.036, 0.044, 0.118);',
    '  vec3 nSmoke    = vec3(0.112, 0.052, 0.118);',
    '  vec3 nEmber    = vec3(0.242, 0.088, 0.082);',
    '  vec3 nGlow     = vec3(0.335, 0.128, 0.098);',
    '',
    '  vec3 nightCol = mix(nMidnight, nSmoke, smoothstep(0.38, 0.60, field));',
    '  nightCol = mix(nightCol, nEmber, smoothstep(0.58, 0.82, field));',
    '  nightCol = mix(nightCol, nGlow, smoothstep(0.78, 0.97, field) * 0.72);',
    '  nightCol = mix(nightCol, nVoid, darkTrough * 0.72 * (1.0 - smoothstep(0.82, 0.98, field) * 0.55));',
    '',
    '  /* Subtle outer nocturnal vignette for deep darkroom atmosphere */',
    '  float edgeVignette = smoothstep(0.35, 1.18, length((uv - vec2(0.38, 0.52)) * vec2(1.25, 1.0)));',
    '  nightCol = mix(nightCol, nVoid, edgeVignette * 0.42);',
    '',
    '  /* Smooth theme interpolation between DAY (0.0) and NIGHT (1.0) */',
    '  vec3 col = mix(dayCol, nightCol, u_theme);',
    '',
    '  /* Crisp matte 35mm photographic film grain */',
    '  float g1 = hash12(gl_FragCoord.xy);',
    '  float g2 = hash12(gl_FragCoord.xy + vec2(37.1, 91.7));',
    '  float grain = ((g1 + g2) * 0.5 - 0.5) * mix(0.145, 0.088, u_theme);',
    '  col += vec3(grain);',
    '',
    '  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);',
    '}'
  ].join('\n');

  function initWebGLBackground() {
    var container = document.getElementById('canvas-container');
    if (!container || typeof THREE === 'undefined') {
      if (container) container.classList.add('is-fallback');
      return;
    }

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: false,
        powerPreference: 'high-performance'
      });
    } catch (e) {
      container.classList.add('is-fallback');
      return;
    }

    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(window.innerWidth, window.innerHeight);
    container.appendChild(renderer.domElement);

    var scene = new THREE.Scene();
    var camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    var uniforms = {
      u_time: { value: 6.8 },
      u_resolution: {
        value: new THREE.Vector2(
          window.innerWidth * dpr,
          window.innerHeight * dpr
        )
      },
      u_theme: { value: currentThemeValue }
    };

    var material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms: uniforms,
      depthWrite: false,
      depthTest: false
    });

    var geometry = new THREE.PlaneGeometry(2, 2);
    var mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);

    var reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    var reduceMotion = reducedMotionQuery.matches;
    var rafId = null;
    var lastNow = performance.now();

    function stopLoop() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function scheduleFrame() {
      if (rafId !== null || document.hidden) return;
      lastNow = performance.now();
      rafId = requestAnimationFrame(renderLoop);
    }

    requestBgFrame = scheduleFrame;

    if (reducedMotionQuery.addEventListener) {
      reducedMotionQuery.addEventListener('change', function (e) {
        reduceMotion = e.matches;
        if (!reduceMotion) {
          scheduleFrame();
        } else if (Math.abs(targetThemeValue - currentThemeValue) <= 0.0005) {
          stopLoop();
        }
      });
    }

    function handleResize() {
      var nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(nextDpr);
      renderer.setSize(window.innerWidth, window.innerHeight);
      uniforms.u_resolution.value.set(
        window.innerWidth * nextDpr,
        window.innerHeight * nextDpr
      );
      if (!document.hidden && rafId === null) {
        renderer.render(scene, camera);
      }
    }

    window.addEventListener('resize', handleResize);

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        stopLoop();
      } else {
        scheduleFrame();
      }
    });

    function renderLoop(now) {
      rafId = null;
      if (document.hidden) return;

      var dt = Math.min(Math.max((now - lastNow) * 0.001, 0), 0.1);
      lastNow = now;

      if (!reduceMotion) {
        uniforms.u_time.value += dt;
      }

      var diff = targetThemeValue - currentThemeValue;
      var themeSettling = Math.abs(diff) > 0.0005;
      if (themeSettling) {
        currentThemeValue += diff * (1 - Math.exp(-dt * 4.2));
        if (Math.abs(targetThemeValue - currentThemeValue) <= 0.0005) {
          currentThemeValue = targetThemeValue;
          themeSettling = false;
        }
      } else {
        currentThemeValue = targetThemeValue;
      }
      uniforms.u_theme.value = currentThemeValue;

      renderer.render(scene, camera);

      if (!reduceMotion || themeSettling) {
        rafId = requestAnimationFrame(renderLoop);
      }
    }

    if (document.hidden) {
      renderer.render(scene, camera);
    } else {
      scheduleFrame();
    }
  }

  initWebGLBackground();

  /* ==========================================================================
     3. Accessible Post-Interaction Validation & ARIA Synchronization
     ========================================================================== */

  var supportsUserInvalid = typeof CSS !== 'undefined' &&
    typeof CSS.supports === 'function' &&
    CSS.supports('selector(:user-invalid)');

  var dirtyState = new WeakMap();
  var flagged = new WeakSet();
  var announced = new WeakSet();
  var announceTimer = null;
  var announcedField = null;

  function linkError(el, shown) {
    var errorId = el.dataset && el.dataset.error;
    if (!errorId) return;
    var ids = (el.getAttribute('aria-describedby') || '')
      .split(/\s+/)
      .filter(function (id) { return id && id !== errorId; });
    if (shown) ids.push(errorId);
    if (ids.length) {
      el.setAttribute('aria-describedby', ids.join(' '));
    } else {
      el.removeAttribute('aria-describedby');
    }
  }

  function spokenText(node) {
    var copy = node.cloneNode(true);
    copy.querySelectorAll('[aria-hidden="true"]').forEach(function (n) { n.remove(); });
    copy.querySelectorAll('[role="img"][aria-label]').forEach(function (n) {
      n.replaceWith(n.getAttribute('aria-label') + ': ');
    });
    return copy.textContent.replace(/\s+/g, ' ').trim();
  }

  function announceError(el) {
    if (!liveAnnouncer) return;
    var errorId = el.dataset && el.dataset.error;
    var errorNode = errorId ? document.getElementById(errorId) : null;
    if (!errorNode) return;
    var labelText = el.labels && el.labels[0] ? spokenText(el.labels[0]) + ': ' : '';
    clearTimeout(announceTimer);
    liveAnnouncer.textContent = '';
    announcedField = el;
    announceTimer = setTimeout(function () {
      liveAnnouncer.textContent = labelText + spokenText(errorNode);
    }, 500);
  }

  function isFieldUserInvalid(el) {
    if (supportsUserInvalid) {
      return el.matches(':user-invalid') || el.classList.contains('user-invalid-fallback');
    }
    return el.classList.contains('user-invalid-fallback');
  }

  function syncAria(el, shouldAnnounce) {
    if (!el || !el.matches || !el.matches('input, select, textarea')) return;
    var invalid = isFieldUserInvalid(el);

    if (invalid) {
      if (shouldAnnounce && !announced.has(el)) {
        announceError(el);
        announced.add(el);
      }
      el.setAttribute('aria-invalid', 'true');
      linkError(el, true);
      flagged.add(el);
    } else if (flagged.has(el) || el.getAttribute('aria-invalid') !== 'true') {
      el.setAttribute('aria-invalid', 'false');
      linkError(el, false);
      flagged.delete(el);
      announced.delete(el);
      if (announcedField === el && liveAnnouncer) {
        clearTimeout(announceTimer);
        liveAnnouncer.textContent = '';
      }
    }
  }

  function updateFallbackClasses(el, forceInvalidCheck) {
    if (!el || !el.validity) return;
    var valid = el.validity.valid;
    if (forceInvalidCheck) {
      el.classList.toggle('user-invalid-fallback', !valid);
      return;
    }
    if (!supportsUserInvalid) {
      el.classList.toggle('user-invalid-fallback', !valid);
    } else if (valid) {
      el.classList.remove('user-invalid-fallback');
    }
  }

  if (accessForm) {
    var fields = accessForm.querySelectorAll('input');
    fields.forEach(function (field) {
      field.setAttribute('aria-invalid', 'false');
    });

    accessForm.addEventListener('input', function (event) {
      var target = event.target;
      if (!target || !target.matches('input')) return;
      var state = dirtyState.get(target) || { hasInteracted: false, hasBlurred: false };
      state.hasInteracted = true;
      dirtyState.set(target, state);

      if (target.validity.valid) {
        target.classList.remove('user-invalid-fallback');
      } else if (state.hasBlurred) {
        updateFallbackClasses(target, false);
      }
      syncAria(target, false);
    });

    accessForm.addEventListener('blur', function (event) {
      var target = event.target;
      if (!target || !target.matches('input')) return;
      var state = dirtyState.get(target) || { hasInteracted: false, hasBlurred: false };
      state.hasBlurred = true;
      dirtyState.set(target, state);
      if (state.hasInteracted) {
        updateFallbackClasses(target, false);
      }
      syncAria(target, true);
    }, true);

    /* ==========================================================================
       4. Portal Session Handshake & Secondary Action Feedback
       ========================================================================== */

    var statusResetTimer = null;
    var statusContainer = statusText ? statusText.closest('.status') : null;
    var statusReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    if (statusText) {
      statusText.addEventListener('animationend', function () {
        statusText.classList.remove('is-updating');
      });
    }

    function animateStatusSwap() {
      if (!statusText || statusReducedMotion.matches) return;
      statusText.classList.remove('is-updating');
      void statusText.offsetWidth;
      statusText.classList.add('is-updating');
    }

    function setTransientStatus(message, durationMs, isError) {
      if (!statusText) return;
      clearTimeout(statusResetTimer);
      if (statusText.textContent !== message) {
        statusText.textContent = message;
        animateStatusSwap();
      }
      if (statusContainer) {
        statusContainer.classList.toggle('is-error', Boolean(isError));
      }
      if (durationMs > 0) {
        statusResetTimer = setTimeout(function () {
          var idleMsg = 'SYSTEM ONLINE. AUTH READY.';
          if (statusText.textContent !== idleMsg) {
            statusText.textContent = idleMsg;
            animateStatusSwap();
          }
          if (statusContainer) {
            statusContainer.classList.remove('is-error');
          }
        }, durationMs);
      }
    }

    function triggerShake(field) {
      var group = field.closest('.input-group');
      if (!group) return;
      group.classList.remove('is-shaking');
      void group.offsetWidth;
      group.classList.add('is-shaking');
    }

    accessForm.addEventListener('submit', function (event) {
      event.preventDefault();
      var firstInvalid = null;

      fields.forEach(function (field) {
        if (!field.validity.valid) {
          dirtyState.set(field, { hasInteracted: true, hasBlurred: true });
          updateFallbackClasses(field, true);
          announced.add(field);
          syncAria(field, false);
          triggerShake(field);
          if (!firstInvalid) firstInvalid = field;
        } else {
          field.classList.remove('user-invalid-fallback');
          syncAria(field, false);
        }
      });

      if (firstInvalid) {
        firstInvalid.focus();
        setTransientStatus('AUTH HALTED. CREDENTIALS REQUIRED.', 3600, true);
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Verifying Handshake...';
      }
      setTransientStatus('ESTABLISHING AES-256 TUNNEL...', 0, false);

      setTimeout(function () {
        if (submitBtn) {
          submitBtn.textContent = 'Session Initialized';
        }
        setTransientStatus('HANDSHAKE VERIFIED. NODE SYNCED.', 3600, false);
        if (liveAnnouncer) {
          liveAnnouncer.textContent = 'Session initialized. Handshake verified.';
        }

        setTimeout(function () {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Initialize Session';
          }
        }, 2200);
      }, 850);
    });

    document.querySelectorAll('.auth-link').forEach(function (link) {
      link.addEventListener('click', function (event) {
        event.preventDefault();
        var action = link.getAttribute('data-action');
        if (action === 'recover') {
          setTransientStatus('RECOVERY CHANNEL STANDBY // DEMO MODE.', 3200, false);
        } else if (action === 'register') {
          setTransientStatus('ENTITY PROVISIONING QUEUED // DEMO MODE.', 3200, false);
        }
      });
    });
  }
})();
