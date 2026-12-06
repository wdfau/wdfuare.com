(() => {
  'use strict';

  /* -------------------------------------------------------------------------
   * 1. Astronomical Constants & Dataset (Epoch: 2027-01-01 00:00 UTC)
   * ------------------------------------------------------------------------- */
  const J2000_MS = Date.UTC(2000, 0, 1, 12, 0, 0);
  const EPOCH_2027_MS = Date.UTC(2027, 0, 1, 0, 0, 0);
  const MS_PER_DAY = 86400000;
  const EPOCH_2027_DAYS_SINCE_J2000 = (EPOCH_2027_MS - J2000_MS) / MS_PER_DAY; // 9861.5

  // Single source of truth for both 3D simulation and UI info drawer
  const BODIES = [
    {
      key: 'sun',
      name: 'Sun',
      navLabel: 'SUN',
      id: 'OBJECT ID: 000-S',
      swatch: '#f59e0b',
      desc: 'A nearly perfect sphere of hot plasma at the center of the Solar System. It provides energy for life on Earth.',
      motionNote: 'Rotates on its axis in ~27 days (faster at the equator than the poles); its gravity anchors all 8 planets in orbit.',
      diam: '1.39M KM',
      day: '27 DAYS',
      orb: 'N/A',
      temp: '5505°C',
      tiltLabel: '7.25°',
      tiltDeg: 7.25,
      radius: 4.8,
      orbitRadius: 0,
      periodDays: 0,
      rotDays: 27,
      retrograde: false,
      L0: 0,
      isSun: true
    },
    {
      key: 'mercury',
      name: 'Mercury',
      navLabel: 'MERCURY',
      id: 'OBJECT ID: 001-M',
      swatch: '#9a9a9a',
      desc: 'The smallest planet in the Solar System and the closest to the Sun. It has no atmosphere to retain heat.',
      motionNote: 'Zips around the Sun in just 88 Earth days while spinning very slowly — 3 spins for every 2 orbits.',
      diam: '4,879 KM',
      day: '58.6 DAYS',
      orb: '88 DAYS',
      temp: '167°C',
      tiltLabel: '0.03°',
      tiltDeg: 0.03,
      radius: 0.72,
      orbitRadius: 9.0,
      periodDays: 87.9691,
      rotDays: 58.646,
      retrograde: false,
      L0: 252.25
    },
    {
      key: 'venus',
      name: 'Venus',
      navLabel: 'VENUS',
      id: 'OBJECT ID: 002-V',
      swatch: '#d9be83',
      desc: "Often called Earth's twin due to size similarity, but has a thick, toxic atmosphere and runaway greenhouse effect.",
      motionNote: 'Spins backwards (retrograde) so slowly that one Venusian day is longer than its 224.7-day year.',
      diam: '12,104 KM',
      day: '243 DAYS',
      orb: '224.7 DAYS',
      temp: '464°C',
      tiltLabel: '177.4°',
      tiltDeg: 177.4,
      radius: 1.15,
      orbitRadius: 13.0,
      periodDays: 224.7008,
      rotDays: 243.025,
      retrograde: true,
      L0: 181.98
    },
    {
      key: 'earth',
      name: 'Earth',
      navLabel: 'EARTH',
      id: 'OBJECT ID: 003-E',
      swatch: '#2a7de1',
      desc: 'Our home planet. The only world we know that supports life, with liquid water oceans covering 70%.',
      motionNote: 'Spins once every 24 hours on a 23.4° axial tilt (creating our seasons) while carrying the Moon around the Sun.',
      diam: '12,742 KM',
      day: '24 HOURS',
      orb: '365.2 DAYS',
      temp: '15°C',
      tiltLabel: '23.4°',
      tiltDeg: 23.44,
      radius: 1.32,
      orbitRadius: 18.2,
      periodDays: 365.25636,
      rotDays: 0.99727,
      retrograde: false,
      L0: 100.46
    },
    {
      key: 'moon',
      name: 'Moon',
      navLabel: 'MOON',
      id: 'OBJECT ID: 301-L',
      swatch: '#bcbcbc',
      desc: "Earth's only natural satellite. Its gravitational pull drives ocean tides and helps stabilize Earth's axial tilt.",
      motionNote: 'Orbits Earth every 27.3 days while rotating at the exact same rate (tidal locking), always showing Earth the same face.',
      diam: '3,474 KM',
      day: '27.3 DAYS',
      orb: '27.3 DAYS',
      temp: '-20°C',
      tiltLabel: '6.7°',
      tiltDeg: 6.68,
      radius: 0.38,
      orbitRadius: 2.75,
      periodDays: 27.32166,
      rotDays: 27.32166,
      retrograde: false,
      L0: 218.32,
      parentKey: 'earth'
    },
    {
      key: 'mars',
      name: 'Mars',
      navLabel: 'MARS',
      id: 'OBJECT ID: 004-R',
      swatch: '#cf5322',
      desc: 'The Red Planet. Host to Olympus Mons, the largest volcano in the solar system, and ancient dry lake beds.',
      motionNote: 'Shares an Earth-like 24.6-hour day and 25.2° tilt, giving Mars familiar seasons nearly twice as long as ours.',
      diam: '6,779 KM',
      day: '24.6 HOURS',
      orb: '687 DAYS',
      temp: '-65°C',
      tiltLabel: '25.2°',
      tiltDeg: 25.19,
      radius: 0.95,
      orbitRadius: 24.2,
      periodDays: 686.98,
      rotDays: 1.02596,
      retrograde: false,
      L0: 355.45
    },
    {
      key: 'jupiter',
      name: 'Jupiter',
      navLabel: 'JUPITER',
      id: 'OBJECT ID: 005-J',
      swatch: '#c98856',
      desc: 'The largest planet in the system, a gas giant with 95 known moons and a Great Red Spot that is a centuries-old storm.',
      motionNote: 'The fastest-spinning planet in the Solar System — completes a full rotation in under 10 hours while taking 11.8 years per orbit.',
      diam: '139,820 KM',
      day: '9.9 HOURS',
      orb: '11.8 YEARS',
      temp: '-110°C',
      tiltLabel: '3.1°',
      tiltDeg: 3.13,
      radius: 2.9,
      orbitRadius: 32.5,
      periodDays: 4332.589,
      rotDays: 0.41354,
      retrograde: false,
      L0: 34.4
    },
    {
      key: 'saturn',
      name: 'Saturn',
      navLabel: 'SATURN',
      id: 'OBJECT ID: 006-S',
      swatch: '#e3cc92',
      desc: 'Adorned with a dazzling, complex system of icy rings, Saturn is the farthest planet visible to the naked eye.',
      motionNote: 'Tilted 26.7° so its expansive icy rings change viewing angle over its 29.4-year journey around the Sun.',
      diam: '116,460 KM',
      day: '10.7 HOURS',
      orb: '29.4 YEARS',
      temp: '-140°C',
      tiltLabel: '26.7°',
      tiltDeg: 26.73,
      radius: 2.35,
      orbitRadius: 42.5,
      periodDays: 10759.22,
      rotDays: 0.44401,
      retrograde: false,
      L0: 49.94,
      hasSaturnRings: true
    },
    {
      key: 'uranus',
      name: 'Uranus',
      navLabel: 'URANUS',
      id: 'OBJECT ID: 007-U',
      swatch: '#83dce8',
      desc: 'An ice giant that rotates on its side. Its blue-green color comes from methane in its cold atmosphere.',
      motionNote: 'Knocked onto a 97.8° tilt so it appears to roll sideways along its 84-year orbit with faint vertical rings.',
      diam: '50,724 KM',
      day: '17.2 HOURS',
      orb: '84 YEARS',
      temp: '-195°C',
      tiltLabel: '97.8°',
      tiltDeg: 97.77,
      radius: 1.75,
      orbitRadius: 51.8,
      periodDays: 30685.4,
      rotDays: 0.71833,
      retrograde: true,
      L0: 313.23,
      hasUranusRings: true
    },
    {
      key: 'neptune',
      name: 'Neptune',
      navLabel: 'NEPTUNE',
      id: 'OBJECT ID: 008-N',
      swatch: '#2d5ed4',
      desc: 'The most distant major planet orbiting our Sun. It is dark, cold and whipped by supersonic winds.',
      motionNote: 'Takes 164.8 Earth years to circle the Sun once — it completed its first full orbit since discovery in 2011.',
      diam: '49,244 KM',
      day: '16.1 HOURS',
      orb: '164.8 YEARS',
      temp: '-201°C',
      tiltLabel: '28.3°',
      tiltDeg: 28.32,
      radius: 1.68,
      orbitRadius: 59.5,
      periodDays: 60189.0,
      rotDays: 0.67125,
      retrograde: false,
      L0: 304.88
    }
  ];

  const OUTER_ORBIT_RADIUS = 62.5;
  const DEG2RAD = Math.PI / 180;

  /* -------------------------------------------------------------------------
   * 2. Theme Management (Defaults to Dark Mode; persists explicit Light/Dark choice)
   * ------------------------------------------------------------------------- */
  const colorSchemeMeta = document.querySelector('meta[name="color-scheme"]');
  const reducedMotionMql = window.matchMedia('(prefers-reduced-motion: reduce)');
  let webglReady = false;

  function getStoredScheme() {
    try {
      const val = localStorage.getItem('color-scheme');
      return val === 'light' || val === 'dark' ? val : null;
    } catch {
      return null;
    }
  }

  function getEffectiveScheme() {
    return getStoredScheme() ?? 'dark';
  }

  function applyColorSchemeToMeta(immediate = false) {
    const scheme = getEffectiveScheme();
    if (colorSchemeMeta) {
      colorSchemeMeta.content = scheme;
    }
    if (webglReady) {
      syncSceneTheme(immediate);
    }
  }

  function toggleTheme() {
    const target = getEffectiveScheme() === 'dark' ? 'light' : 'dark';

    try {
      if (target === 'light') {
        localStorage.setItem('color-scheme', 'light');
      } else {
        localStorage.removeItem('color-scheme');
      }
    } catch {
      if (colorSchemeMeta) colorSchemeMeta.content = target;
      if (webglReady) syncSceneTheme();
      return;
    }

    applyColorSchemeToMeta();
    const liveStatusEl = document.getElementById('live-status');
    if (liveStatusEl) {
      liveStatusEl.textContent = '';
      requestAnimationFrame(() => {
        liveStatusEl.textContent = `Switched to ${target} mode`;
      });
    }
  }

  window.addEventListener('storage', (e) => {
    if (e.key === 'color-scheme' || e.key === null) {
      applyColorSchemeToMeta();
    }
  });

  /* -------------------------------------------------------------------------
   * 3. Deterministic Noise Helper (Starfield); Planetary Maps in textures.js
   * ------------------------------------------------------------------------- */
  function seededNoise(x, y, seed) {
    const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
    return n - Math.floor(n);
  }

  /* -------------------------------------------------------------------------
   * 4. Three.js Scene Setup (with graceful interactive 2D SVG fallback if WebGL is unavailable)
   * ------------------------------------------------------------------------- */
  const container = document.getElementById('canvas-container');
  const labelsLayer = document.getElementById('labels-layer');

  function initStaticOrbitalFallback() {
    const svgNS = 'http://www.w3.org/2000/svg';
    const wrap = document.createElement('div');
    wrap.className = 'webgl-fallback';
    wrap.setAttribute('role', 'region');
    wrap.setAttribute('aria-label', 'Interactive 2D Solar System orbital diagram');

    const banner = document.createElement('div');
    banner.className = 'webgl-fallback-banner';
    banner.textContent = '3D WEBGL UNAVAILABLE ON THIS DEVICE · INTERACTIVE 2D ORBITAL DIAGRAM';
    wrap.appendChild(banner);

    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '-420 -215 840 430');
    svg.setAttribute('class', 'webgl-fallback-svg');

    const orbitScale = 6.2;
    const tiltY = 0.44;
    const orbitEls = new Map();
    const bodyGroups = [];

    // Draw concentric dashed orbits
    BODIES.forEach((body, idx) => {
      if (!body.orbitRadius || body.parentKey) return;
      const rx = body.orbitRadius * orbitScale;
      const ry = rx * tiltY;
      const ellipse = document.createElementNS(svgNS, 'ellipse');
      ellipse.setAttribute('cx', '0');
      ellipse.setAttribute('cy', '0');
      ellipse.setAttribute('rx', rx.toFixed(1));
      ellipse.setAttribute('ry', ry.toFixed(1));
      ellipse.setAttribute('class', 'fallback-orbit');
      ellipse.dataset.index = String(idx);
      svg.appendChild(ellipse);
      orbitEls.set(idx, ellipse);
    });

    // Draw interactive celestial bodies at 2027.01.01 real longitudes
    const planetPositions = new Map();
    BODIES.forEach((body, idx) => {
      const g = document.createElementNS(svgNS, 'g');
      g.setAttribute('class', 'fallback-body');
      g.setAttribute('role', 'button');
      g.setAttribute('tabindex', '0');
      g.setAttribute('aria-label', `Inspect ${body.name}`);
      g.dataset.index = String(idx);

      let cx = 0;
      let cy = 0;
      if (body.parentKey) {
        const parent = planetPositions.get(body.parentKey) || { x: 0, y: 0 };
        const rad = ((body.L0 || 0) * Math.PI) / 180;
        cx = parent.x + Math.cos(rad) * 20;
        cy = parent.y + Math.sin(rad) * 11;
      } else if (body.orbitRadius) {
        const rad = ((body.L0 || 0) * Math.PI) / 180;
        cx = Math.cos(rad) * body.orbitRadius * orbitScale;
        cy = Math.sin(rad) * body.orbitRadius * orbitScale * tiltY;
      }
      planetPositions.set(body.key, { x: cx, y: cy });

      const r = body.isSun ? 22 : Math.max(4.5, Math.min(14, body.radius * 4.6));
      if (body.hasSaturnRings) {
        const ring = document.createElementNS(svgNS, 'ellipse');
        ring.setAttribute('cx', cx.toFixed(1));
        ring.setAttribute('cy', cy.toFixed(1));
        ring.setAttribute('rx', (r * 2.1).toFixed(1));
        ring.setAttribute('ry', (r * 0.72).toFixed(1));
        ring.setAttribute('transform', `rotate(-18 ${cx.toFixed(1)} ${cy.toFixed(1)})`);
        ring.setAttribute('class', 'fallback-saturn-ring');
        g.appendChild(ring);
      }

      const circle = document.createElementNS(svgNS, 'circle');
      circle.setAttribute('cx', cx.toFixed(1));
      circle.setAttribute('cy', cy.toFixed(1));
      circle.setAttribute('r', r.toFixed(1));
      circle.setAttribute('fill', body.swatch);
      circle.setAttribute('class', 'fallback-planet');
      g.appendChild(circle);

      if (body.key !== 'moon') {
        const label = document.createElementNS(svgNS, 'text');
        label.setAttribute('x', cx.toFixed(1));
        label.setAttribute('y', (cy + r + 13).toFixed(1));
        label.setAttribute('text-anchor', 'middle');
        label.setAttribute('class', 'fallback-label');
        label.textContent = body.navLabel;
        g.appendChild(label);
      }

      svg.appendChild(g);
      bodyGroups.push({ idx, body, g });
    });

    wrap.appendChild(svg);
    container.insertBefore(wrap, labelsLayer);

    const hintEl = document.getElementById('interaction-hint');
    if (hintEl) {
      hintEl.textContent = '3D WEBGL UNAVAILABLE · CLICK ANY PLANET ON THE DIAGRAM OR BELOW TO INSPECT';
    }

    const infoPanel = document.getElementById('info-panel');
    const fallbackCardInner = infoPanel.querySelector('.card-inner');
    if (fallbackCardInner) {
      fallbackCardInner.addEventListener('animationend', () => {
        fallbackCardInner.classList.remove('is-swapping');
      });
    }
    const pSwatch = document.getElementById('p-swatch');
    const pName = document.getElementById('p-name');
    const pId = document.getElementById('p-id');
    const pDesc = document.getElementById('p-desc');
    const pMotion = document.getElementById('p-motion');
    const pDiam = document.getElementById('p-diam');
    const pDay = document.getElementById('p-day');
    const pOrb = document.getElementById('p-orb');
    const pTemp = document.getElementById('p-temp');
    const pTilt = document.getElementById('p-tilt');
    const pLon = document.getElementById('p-lon');
    const navButtons = Array.from(document.querySelectorAll('.nav-item'));
    const speedControl = document.querySelector('.speed-control');
    if (speedControl) speedControl.setAttribute('hidden', '');

    let fallbackSelected = -1;

    function syncFallbackSelection() {
      navButtons.forEach((btn) => {
        const active = Number(btn.dataset.index) === fallbackSelected;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
      orbitEls.forEach((el, idx) => el.classList.toggle('is-active', idx === fallbackSelected));
      bodyGroups.forEach(({ idx, g }) => g.classList.toggle('is-active', idx === fallbackSelected));
    }

    function openFallbackBody(index) {
      const body = BODIES[index];
      if (!body) return;
      const wasOpen = infoPanel.classList.contains('active') && fallbackSelected !== index;
      fallbackSelected = index;
      if (hintEl) hintEl.classList.add('is-dismissed');
      pSwatch.style.backgroundColor = body.swatch;
      pName.textContent = body.name;
      pId.textContent = body.id;
      pDesc.textContent = body.desc;
      pMotion.textContent = body.motionNote;
      pDiam.textContent = body.diam;
      pDay.textContent = body.day;
      pOrb.textContent = body.orb;
      pTemp.textContent = body.temp;
      pTilt.textContent = body.tiltLabel;
      pLon.textContent = body.isSun ? 'CENTER' : `${Number(body.L0 || 0).toFixed(1)}°`;
      if (wasOpen && fallbackCardInner && !reducedMotionMql.matches) {
        fallbackCardInner.classList.remove('is-swapping');
        void fallbackCardInner.offsetWidth;
        fallbackCardInner.classList.add('is-swapping');
      }
      infoPanel.inert = false;
      infoPanel.classList.add('active');
      syncFallbackSelection();
    }

    function closeFallbackBody() {
      fallbackSelected = -1;
      infoPanel.classList.remove('active');
      infoPanel.inert = true;
      syncFallbackSelection();
    }

    bodyGroups.forEach(({ idx, g }) => {
      g.addEventListener('click', () => (idx === fallbackSelected ? closeFallbackBody() : openFallbackBody(idx)));
      g.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          idx === fallbackSelected ? closeFallbackBody() : openFallbackBody(idx);
        }
      });
    });

    navButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.index);
        idx === fallbackSelected ? closeFallbackBody() : openFallbackBody(idx);
      });
    });

    document.getElementById('close-btn')?.addEventListener('click', closeFallbackBody);
    document.getElementById('overview-btn')?.addEventListener('click', closeFallbackBody);
    document.getElementById('home-btn')?.addEventListener('click', closeFallbackBody);
    document.getElementById('theme-btn')?.addEventListener('click', toggleTheme);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && fallbackSelected !== -1) {
        e.preventDefault();
        closeFallbackBody();
      }
    });

    applyColorSchemeToMeta();
    window.focusPlanet = openFallbackBody;
    window.hideInfo = closeFallbackBody;
    window.toggleTheme = toggleTheme;
  }

  let renderer = null;
  try {
    if (typeof THREE !== 'undefined') {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    }
  } catch {
    renderer = null;
  }

  if (!renderer) {
    initStaticOrbitalFallback();
    return;
  }

  webglReady = true;
  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 1500);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;
  container.insertBefore(renderer.domElement, labelsLayer);

  // Physically balanced lighting so sunlit hemispheres stay rich & textured (never blown out white)
  const sunLight = new THREE.PointLight(0xfff4e0, 1.25, 420, 0.32);
  sunLight.position.set(0, 0, 0);
  scene.add(sunLight);

  const ambientLight = new THREE.AmbientLight(0xffffff, 0.42);
  scene.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x6b7b99, 0.22);
  scene.add(hemiLight);

  // Subtle architectural starfield (visible only in Dark Mode)
  const starGeo = new THREE.BufferGeometry();
  const starCount = 420;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = seededNoise(i, 1, 99) * Math.PI * 2;
    const phi = Math.acos(2 * seededNoise(i, 2, 99) - 1);
    const r = 340 + seededNoise(i, 3, 99) * 180;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 1.4,
    transparent: true,
    opacity: 0
  });
  const starField = new THREE.Points(starGeo, starMat);
  scene.add(starField);

  /* -------------------------------------------------------------------------
   * 5. Build Celestial Bodies, Orbits, Hit-Spheres & 2D Labels
   * ------------------------------------------------------------------------- */
  const bodyNodes = [];
  const hitMeshes = [];
  const orbitLines = [];
  const orbitGlowRings = [];
  const orbitHitMeshes = [];
  const atmosphereMeshes = [];
  let earthNode = null;
  let sunGlowSprite = null;

  const maxAnisotropy = Math.min(renderer.capabilities.getMaxAnisotropy() || 4, 8);

  const BUMP_SCALES = {
    mercury: 0.048,
    venus: 0.015,
    earth: 0.036,
    moon: 0.035,
    mars: 0.044,
    jupiter: 0.018,
    saturn: 0.012,
    neptune: 0.016
  };

  const ATMOSPHERE_SPECS = {
    venus: { color: 0xf4d28b, darkIntensity: 0.62, lightIntensity: 0.36, power: 3.1 },
    earth: { color: 0x5ab2ff, darkIntensity: 0.82, lightIntensity: 0.48, power: 2.9 },
    mars: { color: 0xe67c4c, darkIntensity: 0.44, lightIntensity: 0.24, power: 3.4 },
    jupiter: { color: 0xf0c794, darkIntensity: 0.34, lightIntensity: 0.18, power: 3.6 },
    saturn: { color: 0xecd89c, darkIntensity: 0.32, lightIntensity: 0.18, power: 3.6 },
    uranus: { color: 0x82ecf8, darkIntensity: 0.56, lightIntensity: 0.32, power: 3.0 },
    neptune: { color: 0x4b8aff, darkIntensity: 0.68, lightIntensity: 0.38, power: 2.9 }
  };

  function createDashedOrbitRing(radius, segments = 180) {
    const pts = [];
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, -Math.sin(a) * radius));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineDashedMaterial({
      color: 0xd8d8d8,
      dashSize: Math.max(0.55, radius * 0.03),
      gapSize: Math.max(0.32, radius * 0.017),
      transparent: true,
      opacity: 0.65
    });
    const line = new THREE.Line(geo, mat);
    line.computeLineDistances();
    return line;
  }

  function createOrbitHighlightBand(radius, isMoon = false) {
    const halfWidth = isMoon ? 0.032 : Math.max(0.055, radius * 0.0024);
    const geo = new THREE.RingGeometry(radius - halfWidth, radius + halfWidth, isMoon ? 72 : 180);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      opacity: 0
    });
    const ring = new THREE.Mesh(geo, mat);
    ring.rotation.x = Math.PI / 2;
    return ring;
  }

  BODIES.forEach((data, index) => {
    const pivot = new THREE.Group();
    const tiltGroup = new THREE.Group();
    tiltGroup.rotation.z = data.tiltDeg * DEG2RAD;
    pivot.add(tiltGroup);

    const sphereGeo = new THREE.SphereGeometry(data.radius, 64, 48);
    const maps = window.SolarTextures.createPlanetMaps(data.key, maxAnisotropy);

    let mat;
    if (data.isSun) {
      mat = new THREE.MeshBasicMaterial({ map: maps.map });
    } else {
      const matParams = {
        map: maps.map,
        roughness: maps.roughnessMap ? 1.0 : (data.key === 'jupiter' || data.key === 'saturn' ? 0.86 : 0.84),
        metalness: data.key === 'earth' ? 0.08 : 0.03
      };
      if (maps.bumpMap) {
        matParams.bumpMap = maps.bumpMap;
        matParams.bumpScale = BUMP_SCALES[data.key] || 0.02;
      }
      if (maps.roughnessMap) {
        matParams.roughnessMap = maps.roughnessMap;
      }
      mat = new THREE.MeshStandardMaterial(matParams);
    }

    const mesh = new THREE.Mesh(sphereGeo, mat);
    mesh.userData.bodyIndex = index;
    tiltGroup.add(mesh);

    // Separate drifting 3D cloud deck sphere on Earth
    let cloudMesh = null;
    if (maps.cloudMap) {
      const cloudGeo = new THREE.SphereGeometry(data.radius * 1.016, 64, 48);
      const cloudMat = new THREE.MeshStandardMaterial({
        map: maps.cloudMap,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        roughness: 0.94,
        metalness: 0
      });
      cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
      tiltGroup.add(cloudMesh);
    }

    // Physically inspired Fresnel atmospheric limb halo
    const atmoSpec = ATMOSPHERE_SPECS[data.key];
    if (atmoSpec) {
      const atmoMesh = window.SolarTextures.createAtmosphereMesh(
        data.radius,
        atmoSpec.color,
        atmoSpec.darkIntensity,
        atmoSpec.power
      );
      atmoMesh.userData.atmoSpec = atmoSpec;
      pivot.add(atmoMesh);
      atmosphereMeshes.push(atmoMesh);
    }

    // Subtle axial pole marker on Earth so kids can observe the 23.4° axial tilt
    if (data.key === 'earth') {
      const axisGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, -data.radius * 1.5, 0),
        new THREE.Vector3(0, data.radius * 1.5, 0)
      ]);
      const axisMat = new THREE.LineBasicMaterial({
        color: 0x888888,
        transparent: true,
        opacity: 0.45
      });
      tiltGroup.add(new THREE.Line(axisGeo, axisMat));
    }

    // Luminous multi-layered coronal halo around the Sun
    if (data.isSun) {
      const glowMat = new THREE.SpriteMaterial({
        map: window.SolarTextures.createSunGlowTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0.88
      });
      sunGlowSprite = new THREE.Sprite(glowMat);
      sunGlowSprite.scale.set(data.radius * 3.25, data.radius * 3.25, 1);
      pivot.add(sunGlowSprite);
    }

    // Saturn's high-resolution 1024px multi-ringlet icy ring system (C, B, Cassini, A, Encke, F)
    if (data.hasSaturnRings && maps.ringMap) {
      const ringGeo = new THREE.RingGeometry(data.radius * 1.28, data.radius * 2.42, 128);
      const pos = ringGeo.attributes.position;
      const uv = ringGeo.attributes.uv;
      const maxR = data.radius * 2.42;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        uv.setXY(i, 0.5 + (vx / (maxR * 2)), 0.5 + (vy / (maxR * 2)));
      }
      const ringMat = new THREE.MeshBasicMaterial({
        map: maps.ringMap,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        opacity: 0.95
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = Math.PI / 2;
      tiltGroup.add(ringMesh);
    }

    // Uranus's delicate tilted double ice-ring system
    if (data.hasUranusRings) {
      const innerRing = new THREE.Mesh(
        new THREE.RingGeometry(data.radius * 1.32, data.radius * 1.54, 96),
        new THREE.MeshBasicMaterial({
          color: 0xa6e8f2,
          side: THREE.DoubleSide,
          transparent: true,
          depthWrite: false,
          opacity: 0.22
        })
      );
      innerRing.rotation.x = Math.PI / 2;
      tiltGroup.add(innerRing);

      const epsilonRing = new THREE.Mesh(
        new THREE.RingGeometry(data.radius * 1.62, data.radius * 1.69, 96),
        new THREE.MeshBasicMaterial({
          color: 0xd0f7fc,
          side: THREE.DoubleSide,
          transparent: true,
          depthWrite: false,
          opacity: 0.45
        })
      );
      epsilonRing.rotation.x = Math.PI / 2;
      tiltGroup.add(epsilonRing);
    }

    // Generous invisible raycast hit-sphere so fast/small planets (Mercury, Mars, Moon) are effortless to click
    const hitRadius = Math.max(data.radius * 1.5, data.key === 'moon' ? 1.15 : 1.75);
    const hitMesh = new THREE.Mesh(
      new THREE.SphereGeometry(hitRadius, 12, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.userData.bodyIndex = index;
    pivot.add(hitMesh);
    hitMeshes.push(hitMesh);

    // Orbit ring + crisp highlight band + invisible torus corridor for effortless orbit hover/click
    let orbitLine = null;
    if (data.orbitRadius > 0) {
      orbitLine = createDashedOrbitRing(data.orbitRadius, data.parentKey ? 72 : 200);
      orbitLine.userData.bodyIndex = index;

      const orbitGlowRing = createOrbitHighlightBand(data.orbitRadius, Boolean(data.parentKey));
      orbitGlowRing.userData.bodyIndex = index;

      const hitTubeRadius = data.parentKey
        ? 0.45
        : data.orbitRadius < 15
          ? 1.1
          : data.orbitRadius < 28
            ? 1.35
            : 1.65;
      const orbitHitMesh = new THREE.Mesh(
        new THREE.TorusGeometry(data.orbitRadius, hitTubeRadius, 8, data.parentKey ? 48 : 96),
        new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
      );
      orbitHitMesh.rotation.x = Math.PI / 2;
      orbitHitMesh.userData.bodyIndex = index;

      if (data.parentKey === 'earth' && earthNode) {
        // Subtle 5.1° lunar orbital inclination
        orbitLine.rotation.x = 5.14 * DEG2RAD;
        orbitGlowRing.rotation.x = Math.PI / 2 + 5.14 * DEG2RAD;
        orbitHitMesh.rotation.x = Math.PI / 2 + 5.14 * DEG2RAD;
        earthNode.pivot.add(orbitLine);
        earthNode.pivot.add(orbitGlowRing);
        earthNode.pivot.add(orbitHitMesh);
      } else {
        scene.add(orbitLine);
        scene.add(orbitGlowRing);
        scene.add(orbitHitMesh);
      }
      orbitLines.push(orbitLine);
      orbitGlowRings.push(orbitGlowRing);
      orbitHitMeshes.push(orbitHitMesh);
    }

    // Attach to parent (Earth for Moon) or Solar System root
    if (data.parentKey === 'earth' && earthNode) {
      earthNode.pivot.add(pivot);
    } else {
      scene.add(pivot);
    }

    // Create 2D projected architectural label (starts hidden until first valid projection)
    const labelEl = document.createElement('div');
    labelEl.className = 'orbit-label is-hidden';
    labelEl.textContent = data.navLabel;
    labelsLayer.appendChild(labelEl);

    const node = {
      index,
      data,
      pivot,
      tiltGroup,
      mesh,
      cloudMesh,
      hitMesh,
      orbitLine,
      labelEl,
      currentLonDeg: data.L0
    };
    bodyNodes.push(node);

    if (data.key === 'earth') {
      earthNode = node;
    }
  });

  let themeBlend = getEffectiveScheme() === 'dark' ? 1 : 0;
  let targetThemeBlend = themeBlend;

  function applySceneThemeBlend(t) {
    ambientLight.intensity = THREE.MathUtils.lerp(0.44, 0.28, t);
    hemiLight.intensity = THREE.MathUtils.lerp(0.22, 0.16, t);
    starMat.opacity = 0.55 * t;
    starField.visible = starMat.opacity > 0.002;
    if (sunGlowSprite) {
      sunGlowSprite.material.opacity = THREE.MathUtils.lerp(0.65, 0.88, t);
    }
    atmosphereMeshes.forEach((m) => {
      const spec = m.userData.atmoSpec;
      const uniforms = m.userData.uniforms;
      if (spec && uniforms) {
        uniforms.uIntensity.value = THREE.MathUtils.lerp(spec.lightIntensity, spec.darkIntensity, t);
      }
    });
  }

  function syncSceneTheme(immediate = false) {
    targetThemeBlend = getEffectiveScheme() === 'dark' ? 1 : 0;
    const snap = immediate || reducedMotionMql.matches;
    if (snap) {
      themeBlend = targetThemeBlend;
      applySceneThemeBlend(themeBlend);
    }
    updateOrbitStyles(snap);
  }

  function updateOrbitStyles(immediate = false) {
    const isDark = getEffectiveScheme() === 'dark';
    const baseHex = isDark ? 0xd4d4d4 : 0x262626;
    const dimHex = isDark ? 0x9c9c9c : 0x4a4a4a;
    const activeHex = isDark ? 0xffffff : 0x000000;
    const hasSelection = selectedIndex !== -1;
    const snap = immediate || reducedMotionMql.matches;

    orbitLines.forEach((line) => {
      const isSelected = line.userData.bodyIndex === selectedIndex;
      const isHovered = line.userData.bodyIndex === hoveredIndex;
      if (!line.userData.targetColor) {
        line.userData.targetColor = new THREE.Color();
      }
      if (isSelected) {
        line.userData.targetColor.setHex(activeHex);
        line.userData.targetOpacity = 1.0;
      } else if (isHovered) {
        line.userData.targetColor.setHex(activeHex);
        line.userData.targetOpacity = 0.95;
      } else if (hasSelection) {
        line.userData.targetColor.setHex(dimHex);
        line.userData.targetOpacity = isDark ? 0.36 : 0.44;
      } else {
        line.userData.targetColor.setHex(baseHex);
        line.userData.targetOpacity = isDark ? 0.64 : 0.74;
      }
      if (snap) {
        line.material.color.copy(line.userData.targetColor);
        line.material.opacity = line.userData.targetOpacity;
      }
    });

    orbitGlowRings.forEach((ring) => {
      const isSelected = ring.userData.bodyIndex === selectedIndex;
      const isHovered = ring.userData.bodyIndex === hoveredIndex;
      if (!ring.userData.targetColor) {
        ring.userData.targetColor = new THREE.Color();
      }
      ring.userData.targetColor.setHex(activeHex);
      ring.userData.targetOpacity = isSelected
        ? (isDark ? 0.55 : 0.62)
        : isHovered
          ? (isDark ? 0.42 : 0.48)
          : 0;
      if (snap) {
        ring.material.color.copy(ring.userData.targetColor);
        const bandScale = THREE.MathUtils.clamp((camState.distance - 28) / 40, 0, 1);
        ring.material.opacity = ring.userData.targetOpacity * bandScale;
        ring.visible = ring.material.opacity > 0.002;
      }
    });
  }

  /* -------------------------------------------------------------------------
   * 6. Simulation State, Speed Curve & 2027.01.01 Ephemeris
   * ------------------------------------------------------------------------- */
  let simDaysSinceJ2000 = EPOCH_2027_DAYS_SINCE_J2000;
  let sliderValue = 22;
  let lastNonZeroSlider = 22;
  let isPaused = reducedMotionMql.matches;
  let daysPerSec = sliderToDaysPerSec(sliderValue);

  let selectedIndex = -1;
  let hoveredIndex = -1;

  // Exponential speed mapping:
  // 0 = paused (0 days/sec), 1 ≈ 0.1 days/sec, 22 = exact 1.0 days/sec, 44 = 10.0 days/sec, 100 ≈ 117.0 months/sec
  function sliderToDaysPerSec(val) {
    const v = Number(val);
    if (v <= 0) return 0;
    return 0.1 * Math.pow(10, v / 22);
  }

  function formatSpeed(dps) {
    if (dps <= 0) return '0.0 days / sec';
    if (dps < 90) {
      return `${dps.toFixed(1)} days / sec`;
    }
    const monthsPerSec = dps / 30;
    return `${monthsPerSec.toFixed(1)} months / sec`;
  }

  function formatSimDate(daysSinceJ2000) {
    const ms = J2000_MS + daysSinceJ2000 * MS_PER_DAY;
    const d = new Date(ms);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${y}.${m}.${day}`;
  }

  function updateBodyPositions(dtSec) {
    const effectiveRate = isPaused ? 0 : daysPerSec;
    simDaysSinceJ2000 += effectiveRate * dtSec;

    bodyNodes.forEach((node) => {
      const { data, pivot, mesh } = node;
      if (data.isSun) {
        // Gentle, clearly legible solar axial spin
        const spinRate = effectiveRate > 0 ? Math.min(effectiveRate / data.rotDays, 1.4) : 0;
        mesh.rotation.y += spinRate * Math.PI * 2 * dtSec * 0.35;
        node.currentLonDeg = 0;
        return;
      }

      // Real mean longitude progression from J2000.0
      const meanMotionDegPerDay = 360 / data.periodDays;
      const lonDeg = ((data.L0 + meanMotionDegPerDay * simDaysSinceJ2000) % 360 + 360) % 360;
      node.currentLonDeg = lonDeg;
      const rad = lonDeg * DEG2RAD;

      // Counter-clockwise orbit when viewed from North Ecliptic Pole (+Y)
      if (data.parentKey === 'earth') {
        const inc = 5.14 * DEG2RAD;
        const x = Math.cos(rad) * data.orbitRadius;
        const zFlat = -Math.sin(rad) * data.orbitRadius;
        pivot.position.set(x, -zFlat * Math.sin(inc), zFlat * Math.cos(inc));
        // Tidally locked: Moon's near side stays facing Earth
        mesh.rotation.y = rad + Math.PI;
      } else {
        pivot.position.set(
          Math.cos(rad) * data.orbitRadius,
          0,
          -Math.sin(rad) * data.orbitRadius
        );
        // Axial spin (clamped cleanly at extreme speeds so textures remain legible without strobing)
        if (effectiveRate > 0) {
          const dir = data.retrograde ? -1 : 1;
          const rawRevsPerSec = effectiveRate / data.rotDays;
          const clampedRevsPerSec = Math.min(rawRevsPerSec, 1.6);
          const spinStep = dir * clampedRevsPerSec * Math.PI * 2 * dtSec * 0.22;
          mesh.rotation.y += spinStep;
          if (node.cloudMesh) {
            node.cloudMesh.rotation.y += spinStep * 1.18;
          }
        }
      }
    });
  }

  /* -------------------------------------------------------------------------
   * 7. Smooth Orbit, Zoom & Planet-Tracking Camera Controller
   * ------------------------------------------------------------------------- */
  const camState = {
    azimuth: 0,           // Horizontal orbit angle around target (rad)
    elevation: 0.56,      // Pitch above ecliptic plane (rad, ~32°)
    distance: 152,        // Current distance from target
    targetAzimuth: 0,
    targetElevation: 0.56,
    targetDistance: 152,
    viewOffsetX: 0,       // Smooth screen-space shift to keep focused planet clear of #info-panel
    targetViewOffsetX: 0,
    viewOffsetY: 0,
    targetViewOffsetY: 0,
    lookAt: new THREE.Vector3(0, 0, 0),
    desiredLookAt: new THREE.Vector3(0, 0, 0)
  };

  function computeOverviewCamera(width, height) {
    const aspect = Math.max(width / Math.max(height, 1), 0.35);
    const vFovRad = camera.fov * DEG2RAD;
    const tanHalfV = Math.tan(vFovRad / 2);
    const tanHalfH = tanHalfV * aspect;

    const isPortrait = aspect < 0.85;
    const elev = isPortrait ? 0.78 : 0.54;

    // Fit full OUTER_ORBIT_RADIUS comfortably inside safe header/bottom-dock zone at all viewports
    const horizDist = OUTER_ORBIT_RADIUS / (tanHalfH * (isPortrait ? 0.86 : 0.78));
    const vertDist = (OUTER_ORBIT_RADIUS * Math.sin(elev)) / (tanHalfV * (isPortrait ? 0.62 : 0.54));
    const dist = Math.max(horizDist, vertDist, 108);

    return { dist, elev };
  }

  function computeFocusDistance(body) {
    const mobileScale = window.innerWidth <= 768 ? 1.85 : 1;
    if (body.isSun) return 24 * mobileScale;
    if (body.key === 'earth') return 12.2 * mobileScale; // Frames both Earth and Moon orbit together clearly
    if (body.key === 'moon') return 5.8 * mobileScale;
    if (body.hasSaturnRings) return 18.5 * mobileScale;  // Shows full icy ring system with generous breathing room
    return Math.max(body.radius * 5.6, 8.2) * mobileScale;
  }

  function computeFocusViewOffset(width, height) {
    if (selectedIndex === -1) {
      // Slightly nudge overview upward on desktop so Neptune clears the bottom dock evenly
      return { x: 0, y: window.innerWidth > 768 ? 14 : 0 };
    }
    if (window.innerWidth > 768) {
      // Shift focused planet cleanly to the left of the 352px right-hand info drawer
      return { x: Math.min(width * 0.16, 175), y: 0 };
    }
    // On mobile, shift focused planet cleanly into the upper viewport above the bottom info sheet
    return { x: 0, y: Math.min(height * 0.24, 185) };
  }

  let hasInitializedLayout = false;
  let stageWidth = 1;
  let stageHeight = 1;

  function resetCameraToOverview() {
    let w = stageWidth;
    let h = stageHeight;
    if (!hasInitializedLayout) {
      const rect = container.getBoundingClientRect();
      w = Math.max(1, Math.floor(rect.width));
      h = Math.max(1, Math.floor(rect.height));
    }
    const { dist, elev } = computeOverviewCamera(w, h);
    camState.targetDistance = dist;
    camState.targetElevation = elev;
    camState.desiredLookAt.set(0, 0, 0);
    const off = computeFocusViewOffset(w, h);
    camState.targetViewOffsetX = off.x;
    camState.targetViewOffsetY = off.y;
  }

  function resizeRenderer() {
    const rect = container.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    stageWidth = w;
    stageHeight = h;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);

    const off = computeFocusViewOffset(w, h);
    camState.targetViewOffsetX = off.x;
    camState.targetViewOffsetY = off.y;

    if (selectedIndex === -1) {
      const { dist, elev } = computeOverviewCamera(w, h);
      camState.targetDistance = dist;
      camState.targetElevation = elev;
      if (!hasInitializedLayout) {
        camState.distance = dist;
        camState.elevation = elev;
        camState.viewOffsetX = off.x;
        camState.viewOffsetY = off.y;
        hasInitializedLayout = true;
      }
    }
  }

  // Pointer orbit drag, pinch zoom, wheel zoom & click raycasting
  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2();
  const activePointers = new Map();
  let isDragging = false;
  let dragMoved = false;
  let downX = 0;
  let downY = 0;
  let lastX = 0;
  let lastY = 0;
  let pinchStartDist = 0;
  let pinchStartCamDist = 0;

  function getPointerNDC(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  function hitTestBody(clientX, clientY) {
    getPointerNDC(clientX, clientY);
    raycaster.setFromCamera(pointerNDC, camera);
    // Prioritize direct hits on celestial bodies over orbit corridors behind them
    const bodyHits = raycaster.intersectObjects(hitMeshes, false);
    if (bodyHits.length > 0) {
      return bodyHits[0].object.userData.bodyIndex;
    }
    // Allow hovering/clicking any planet or lunar orbit ring to focus that body
    const orbitHits = raycaster.intersectObjects(orbitHitMeshes, false);
    if (orbitHits.length > 0) {
      return orbitHits[0].object.userData.bodyIndex;
    }
    return -1;
  }

  renderer.domElement.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault(); // Prevent accidental browser text selection while dragging
    if (document.activeElement && document.activeElement !== document.body && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }
    renderer.domElement.setPointerCapture(e.pointerId);
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 1) {
      isDragging = true;
      dragMoved = false;
      downX = lastX = e.clientX;
      downY = lastY = e.clientY;
    } else if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartCamDist = camState.targetDistance;
      dragMoved = true;
      dismissInteractionHint();
    }
  });

  renderer.domElement.addEventListener('pointermove', (e) => {
    if (activePointers.has(e.pointerId)) {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        const curDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (pinchStartDist > 0) {
          const scale = pinchStartDist / Math.max(curDist, 10);
          camState.targetDistance = THREE.MathUtils.clamp(pinchStartCamDist * scale, 4, 480);
        }
        return;
      }

      if (isDragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        if (!dragMoved && Math.hypot(e.clientX - downX, e.clientY - downY) > 6) {
          dragMoved = true;
          container.classList.add('is-dragging');
          document.body.classList.add('is-dragging-canvas');
          dismissInteractionHint();
        }
        if (dragMoved) {
          camState.targetAzimuth -= dx * 0.0065;
          camState.targetElevation = THREE.MathUtils.clamp(
            camState.targetElevation + dy * 0.0055,
            0.08,
            Math.PI / 2 - 0.06
          );
        }
        lastX = e.clientX;
        lastY = e.clientY;
        return;
      }
    }

    // Hover feedback (mouse only)
    if (e.pointerType === 'mouse') {
      const hitIdx = hitTestBody(e.clientX, e.clientY);
      if (hitIdx !== hoveredIndex) {
        hoveredIndex = hitIdx;
        container.classList.toggle('is-hovering-body', hitIdx !== -1);
        updateOrbitStyles();
      }
    }
  });

  function onPointerRelease(e) {
    const wasPrimaryClick = activePointers.size === 1 && isDragging && !dragMoved;
    activePointers.delete(e.pointerId);
    if (activePointers.size === 0) {
      isDragging = false;
      container.classList.remove('is-dragging');
      document.body.classList.remove('is-dragging-canvas');
    }

    if (wasPrimaryClick) {
      const hitIdx = hitTestBody(e.clientX, e.clientY);
      if (hitIdx !== -1) {
        focusPlanet(hitIdx);
      } else if (selectedIndex !== -1) {
        hideInfo();
      }
    }
  }

  renderer.domElement.addEventListener('pointerup', onPointerRelease);
  renderer.domElement.addEventListener('pointercancel', onPointerRelease);
  renderer.domElement.addEventListener('pointerleave', () => {
    if (hoveredIndex !== -1) {
      hoveredIndex = -1;
      container.classList.remove('is-hovering-body');
      updateOrbitStyles();
    }
  });

  renderer.domElement.addEventListener('wheel', (e) => {
    e.preventDefault();
    const factor = Math.exp(e.deltaY * 0.0012);
    camState.targetDistance = THREE.MathUtils.clamp(camState.targetDistance * factor, 4, 480);
  }, { passive: false });

  /* -------------------------------------------------------------------------
   * 8. UI Wiring: Info Drawer, Nav Bar, Speed Controls & Keyboard Shortcuts
   * ------------------------------------------------------------------------- */
  const infoPanel = document.getElementById('info-panel');
  const cardInner = infoPanel.querySelector('.card-inner');
  const interactionHint = document.getElementById('interaction-hint');
  const pSwatch = document.getElementById('p-swatch');
  const pName = document.getElementById('p-name');
  const pId = document.getElementById('p-id');
  const pDesc = document.getElementById('p-desc');
  const pMotion = document.getElementById('p-motion');
  const pDiam = document.getElementById('p-diam');
  const pDay = document.getElementById('p-day');
  const pOrb = document.getElementById('p-orb');
  const pTemp = document.getElementById('p-temp');
  const pTilt = document.getElementById('p-tilt');
  const pLon = document.getElementById('p-lon');
  const simDateEl = document.getElementById('sim-date');

  const homeBtn = document.getElementById('home-btn');
  const epochBtn = document.getElementById('epoch-btn');
  const themeBtn = document.getElementById('theme-btn');
  const closeBtn = document.getElementById('close-btn');
  const overviewBtn = document.getElementById('overview-btn');
  const navButtons = Array.from(document.querySelectorAll('.nav-item'));
  const playPauseBtn = document.getElementById('play-pause-btn');
  const speedSlider = document.getElementById('speed-slider');
  const speedDecBtn = document.getElementById('speed-dec');
  const speedIncBtn = document.getElementById('speed-inc');
  const speedValueEl = document.getElementById('speed-value');
  const liveStatus = document.getElementById('live-status');

  function dismissInteractionHint() {
    if (interactionHint && !interactionHint.classList.contains('is-dismissed')) {
      interactionHint.classList.add('is-dismissed');
    }
  }

  if (cardInner) {
    cardInner.addEventListener('animationend', () => {
      cardInner.classList.remove('is-swapping');
    });
  }

  if (epochBtn) {
    epochBtn.addEventListener('animationend', () => {
      epochBtn.classList.remove('is-pulsing');
    });
  }

  function announce(msg) {
    if (!liveStatus) return;
    liveStatus.textContent = '';
    requestAnimationFrame(() => {
      liveStatus.textContent = msg;
    });
  }

  function populateInfoPanel(body) {
    pSwatch.style.backgroundColor = body.swatch;
    pName.textContent = body.name;
    pId.textContent = body.id;
    pDesc.textContent = body.desc;
    pMotion.textContent = body.motionNote;
    pDiam.textContent = body.diam;
    pDay.textContent = body.day;
    pOrb.textContent = body.orb;
    pTemp.textContent = body.temp;
    pTilt.textContent = body.tiltLabel;
  }

  function syncNavActiveState() {
    navButtons.forEach((btn) => {
      const idx = Number(btn.dataset.index);
      const active = idx === selectedIndex;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  function focusPlanet(index) {
    if (index < 0 || index >= BODIES.length) return;
    const wasOpen = infoPanel.classList.contains('active') && selectedIndex !== index;
    selectedIndex = index;
    const body = BODIES[index];

    dismissInteractionHint();
    populateInfoPanel(body);
    if (wasOpen && cardInner && !reducedMotionMql.matches) {
      cardInner.classList.remove('is-swapping');
      void cardInner.offsetWidth;
      cardInner.classList.add('is-swapping');
    }
    infoPanel.inert = false;
    infoPanel.classList.add('active');

    camState.targetDistance = computeFocusDistance(body);
    camState.targetElevation = body.hasSaturnRings ? 0.36 : 0.42;
    const off = computeFocusViewOffset(stageWidth, stageHeight);
    camState.targetViewOffsetX = off.x;
    camState.targetViewOffsetY = off.y;

    syncNavActiveState();
    updateOrbitStyles();
    announce(`Inspecting ${body.name}`);
  }

  function hideInfo() {
    if (selectedIndex === -1 && !infoPanel.classList.contains('active')) return;
    selectedIndex = -1;
    infoPanel.classList.remove('active');
    infoPanel.inert = true;
    resetCameraToOverview();
    syncNavActiveState();
    updateOrbitStyles();
    announce('Returned to Solar System overview');
  }

  function syncSpeedUI() {
    const activeDps = isPaused ? 0 : daysPerSec;
    const formatted = formatSpeed(activeDps);
    speedSlider.value = String(isPaused ? 0 : sliderValue);
    speedValueEl.textContent = isPaused ? 'PAUSED (0 d/s)' : formatted;
    speedSlider.setAttribute('aria-valuetext', isPaused ? 'Paused, 0 days per second' : formatted.replace('/', 'per'));
    playPauseBtn.setAttribute('aria-pressed', String(isPaused));
    playPauseBtn.setAttribute('aria-label', isPaused ? 'Resume orbital motion' : 'Pause orbital motion');
  }

  function setSpeed(val) {
    const clamped = Math.max(0, Math.min(100, Math.round(Number(val))));
    sliderValue = clamped;
    if (clamped === 0) {
      isPaused = true;
      daysPerSec = 0;
    } else {
      isPaused = false;
      lastNonZeroSlider = clamped;
      daysPerSec = sliderToDaysPerSec(clamped);
    }
    syncSpeedUI();
  }

  function adjustSpeed(delta) {
    const base = isPaused ? 0 : sliderValue;
    setSpeed(base + delta);
  }

  function togglePlayPause() {
    if (isPaused) {
      isPaused = false;
      sliderValue = Math.max(1, lastNonZeroSlider || 22);
      daysPerSec = sliderToDaysPerSec(sliderValue);
      announce(`Resumed at ${formatSpeed(daysPerSec)}`);
    } else {
      isPaused = true;
      announce('Simulation paused');
    }
    syncSpeedUI();
  }

  function resetToEpoch2027() {
    simDaysSinceJ2000 = EPOCH_2027_DAYS_SINCE_J2000;
    updateBodyPositions(0);
    lastDateStr = '2027.01.01';
    simDateEl.textContent = '2027.01.01';
    simDateEl.setAttribute('datetime', '2027-01-01');
    if (epochBtn && !reducedMotionMql.matches) {
      epochBtn.classList.remove('is-pulsing');
      void epochBtn.offsetWidth;
      epochBtn.classList.add('is-pulsing');
    }
    announce('Reset planetary alignment to January 1, 2027');
  }

  // Event listeners
  homeBtn.addEventListener('click', () => {
    hideInfo();
    resetCameraToOverview();
    camState.targetAzimuth = 0;
  });

  epochBtn.addEventListener('click', resetToEpoch2027);
  themeBtn.addEventListener('click', toggleTheme);
  closeBtn.addEventListener('click', hideInfo);
  overviewBtn.addEventListener('click', hideInfo);

  navButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.index);
      if (idx === selectedIndex) {
        hideInfo();
      } else {
        focusPlanet(idx);
      }
    });
  });

  playPauseBtn.addEventListener('click', togglePlayPause);
  speedDecBtn.addEventListener('click', () => adjustSpeed(-1));
  speedIncBtn.addEventListener('click', () => adjustSpeed(1));
  speedSlider.addEventListener('input', (e) => setSpeed(e.target.value));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && selectedIndex !== -1) {
      e.preventDefault();
      hideInfo();
      return;
    }

    // Spacebar toggles Play/Pause when not focused on a button/slider
    if (e.code === 'Space' && !e.repeat) {
      const tag = document.activeElement?.tagName;
      if (tag !== 'BUTTON' && tag !== 'INPUT' && tag !== 'TEXTAREA') {
        e.preventDefault();
        togglePlayPause();
      }
    }
  });

  window.addEventListener('resize', resizeRenderer);

  // Expose compatibility hooks cleanly on window
  window.focusPlanet = focusPlanet;
  window.hideInfo = hideInfo;
  window.toggleTheme = toggleTheme;
  window.setSpeed = setSpeed;
  window.adjustSpeed = adjustSpeed;

  /* -------------------------------------------------------------------------
   * 9. Projected 2D Labels & Main Render Loop
   * ------------------------------------------------------------------------- */
  const worldPos = new THREE.Vector3();
  const projVec = new THREE.Vector3();
  let lastDateStr = '';

  const LABEL_PRIORITY = [0, 3, 6, 7, 5, 2, 8, 9, 1, 4];

  function updateProjectedLabels(width, height) {
    const showMoonLabel = selectedIndex === 3 || selectedIndex === 4 || camState.distance < 34;

    // Order labels so selected & hovered always win collision resolution
    const order = [];
    if (selectedIndex !== -1) order.push(selectedIndex);
    if (hoveredIndex !== -1 && hoveredIndex !== selectedIndex) order.push(hoveredIndex);
    LABEL_PRIORITY.forEach((idx) => {
      if (idx !== selectedIndex && idx !== hoveredIndex) order.push(idx);
    });

    const placedBoxes = [];

    order.forEach((idx) => {
      const node = bodyNodes[idx];
      const { data, pivot, labelEl } = node;
      const isMoon = data.key === 'moon';
      const isHighlighted = idx === selectedIndex || idx === hoveredIndex;

      if (isMoon && !showMoonLabel && !isHighlighted) {
        labelEl.classList.add('is-hidden');
        return;
      }

      pivot.getWorldPosition(worldPos);
      projVec.copy(worldPos);
      projVec.y -= data.radius * 1.15 + 0.55;
      projVec.project(camera);

      if (projVec.z > 1 || projVec.x < -0.98 || projVec.x > 0.98 || projVec.y < -0.95 || projVec.y > 0.95) {
        labelEl.classList.add('is-hidden');
        return;
      }

      const x = (projVec.x * 0.5 + 0.5) * width;
      const y = (-projVec.y * 0.5 + 0.5) * height;
      const estHalfW = data.navLabel.length * 3.6 + 10;
      const box = { x1: x - estHalfW, y1: y + 2, x2: x + estHalfW, y2: y + 20 };

      // De-overlap lower-priority labels cleanly across desktop & mobile
      if (!isHighlighted) {
        const collides = placedBoxes.some(
          (b) => !(box.x2 < b.x1 || box.x1 > b.x2 || box.y2 < b.y1 || box.y1 > b.y2)
        );
        if (collides) {
          labelEl.classList.add('is-hidden');
          return;
        }
      }

      placedBoxes.push(box);
      labelEl.classList.remove('is-hidden');
      labelEl.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, 4px)`;
      labelEl.classList.toggle('is-highlighted', isHighlighted);
    });
  }

  let prevTime = performance.now();
  let rafId = null;

  function startLoop() {
    if (rafId !== null || document.hidden) return;
    prevTime = performance.now();
    rafId = requestAnimationFrame(animate);
  }

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopLoop();
    } else {
      startLoop();
    }
  });

  function animate(now) {
    rafId = null;
    if (document.hidden) return;
    rafId = requestAnimationFrame(animate);

    const dtSec = Math.min(Math.max((now - prevTime) / 1000, 0), 0.1);
    prevTime = now;

    // 1. Advance orbital & rotational mechanics
    updateBodyPositions(dtSec);

    // 2. Update live calendar date readout
    const dateStr = formatSimDate(simDaysSinceJ2000);
    if (dateStr !== lastDateStr) {
      lastDateStr = dateStr;
      simDateEl.textContent = dateStr;
      simDateEl.setAttribute('datetime', dateStr.replace(/\./g, '-'));
    }

    // 3. Track focused planet and update live longitude readout
    if (selectedIndex !== -1) {
      const focusedNode = bodyNodes[selectedIndex];
      focusedNode.pivot.getWorldPosition(worldPos);
      camState.desiredLookAt.copy(worldPos);
      pLon.textContent = focusedNode.data.isSun ? 'CENTER' : `${focusedNode.currentLonDeg.toFixed(1)}°`;
    }

    // 3b. Crossfade 3D scene lighting, stars & atmospheres smoothly with CSS 0.35s theme transition
    const isReduced = reducedMotionMql.matches;
    if (Math.abs(targetThemeBlend - themeBlend) > 0.0005) {
      if (isReduced) {
        themeBlend = targetThemeBlend;
      } else {
        themeBlend += (targetThemeBlend - themeBlend) * (1 - Math.exp(-8.5 * dtSec));
        if (Math.abs(targetThemeBlend - themeBlend) <= 0.0005) {
          themeBlend = targetThemeBlend;
        }
      }
      applySceneThemeBlend(themeBlend);
    }

    // 4. Smoothly interpolate camera spherical coordinates, view offset & lookAt target (dt-normalized)
    const camLambda = isDragging ? 14 : 7.5;
    const smooth = isReduced ? 1 : 1 - Math.exp(-camLambda * dtSec);
    camState.azimuth += (camState.targetAzimuth - camState.azimuth) * smooth;
    camState.elevation += (camState.targetElevation - camState.elevation) * smooth;
    camState.distance += (camState.targetDistance - camState.distance) * smooth;
    camState.viewOffsetX += (camState.targetViewOffsetX - camState.viewOffsetX) * smooth;
    camState.viewOffsetY += (camState.targetViewOffsetY - camState.viewOffsetY) * smooth;
    camState.lookAt.lerp(camState.desiredLookAt, smooth);

    const w = stageWidth;
    const h = stageHeight;
    if (Math.abs(camState.viewOffsetX) > 0.2 || Math.abs(camState.viewOffsetY) > 0.2) {
      camera.setViewOffset(w, h, camState.viewOffsetX, camState.viewOffsetY, w, h);
    } else {
      camera.clearViewOffset();
    }

    const horiz = camState.distance * Math.cos(camState.elevation);
    camera.position.set(
      camState.lookAt.x + Math.sin(camState.azimuth) * horiz,
      camState.lookAt.y + camState.distance * Math.sin(camState.elevation),
      camState.lookAt.z + Math.cos(camState.azimuth) * horiz
    );
    camera.lookAt(camState.lookAt);

    // 4b. Smoothly lerp orbit lines & highlight ribbons (dt-normalized for 60Hz/120Hz parity)
    const orbitSmooth = isReduced ? 1 : 1 - Math.exp(-10 * dtSec);
    const colorSmooth = isReduced ? 1 : 1 - Math.exp(-8.5 * dtSec);
    const bandScale = THREE.MathUtils.clamp((camState.distance - 28) / 40, 0, 1);

    orbitLines.forEach((line) => {
      const targetOp = line.userData.targetOpacity ?? line.material.opacity;
      const opDiff = targetOp - line.material.opacity;
      line.material.opacity = Math.abs(opDiff) > 0.001 ? line.material.opacity + opDiff * orbitSmooth : targetOp;
      if (line.userData.targetColor) {
        line.material.color.lerp(line.userData.targetColor, colorSmooth);
      }
    });

    orbitGlowRings.forEach((ring) => {
      const targetOp = (ring.userData.targetOpacity || 0) * bandScale;
      const opDiff = targetOp - ring.material.opacity;
      ring.material.opacity = Math.abs(opDiff) > 0.001 ? ring.material.opacity + opDiff * orbitSmooth : targetOp;
      ring.visible = ring.material.opacity > 0.002;
      if (ring.userData.targetColor) {
        ring.material.color.lerp(ring.userData.targetColor, colorSmooth);
      }
    });

    // 5. Render scene & update 2D projected labels
    renderer.render(scene, camera);
    updateProjectedLabels(w, h);
  }

  /* -------------------------------------------------------------------------
   * 10. Initialization
   * ------------------------------------------------------------------------- */
  populateInfoPanel(BODIES[3]); // Keep hidden DOM synchronized with single source of truth (Earth)
  resizeRenderer();
  applyColorSchemeToMeta(true);
  syncSpeedUI();
  updateBodyPositions(0);
  startLoop();
})();
