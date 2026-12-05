(() => {
  'use strict';

  /* =========================================================================
   * High-Detail Seamless 3D Spherical Procedural Planetary Texture Engine
   * Generates Albedo, Bump, Roughness, Cloud & Multi-Ringlet Maps with ZERO
   * UV seams and ZERO polar distortion via unit-sphere 3D fBm & crater fields.
   * ========================================================================= */

  // Fast deterministic integer hash -> [0, 1)
  function hash3(ix, iy, iz, seed) {
    let h = (ix * 374761393 + iy * 668265263 + iz * 2147483647 + seed * 1274126177) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function hash1(i, seed) {
    let h = (i * 374761393 + seed * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  // Smooth quintic 3D value noise in [0, 1]
  function noise3(x, y, z, seed) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    const fx = x - ix;
    const fy = y - iy;
    const fz = z - iz;
    const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
    const uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const uz = fz * fz * fz * (fz * (fz * 6 - 15) + 10);

    const n000 = hash3(ix, iy, iz, seed);
    const n100 = hash3(ix + 1, iy, iz, seed);
    const n010 = hash3(ix, iy + 1, iz, seed);
    const n110 = hash3(ix + 1, iy + 1, iz, seed);
    const n001 = hash3(ix, iy, iz + 1, seed);
    const n101 = hash3(ix + 1, iy, iz + 1, seed);
    const n011 = hash3(ix, iy + 1, iz + 1, seed);
    const n111 = hash3(ix + 1, iy + 1, iz + 1, seed);

    const nx00 = n000 + (n100 - n000) * ux;
    const nx10 = n010 + (n110 - n010) * ux;
    const nx01 = n001 + (n101 - n001) * ux;
    const nx11 = n011 + (n111 - n011) * ux;
    const nxy0 = nx00 + (nx10 - nx00) * uy;
    const nxy1 = nx01 + (nx11 - nx01) * uy;
    return nxy0 + (nxy1 - nxy0) * uz;
  }

  // Fractional Brownian Motion in [0, 1]
  function fbm3(x, y, z, octaves, seed) {
    let sum = 0;
    let amp = 0.5;
    let freq = 1;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      sum += amp * noise3(x * freq, y * freq, z * freq, seed + i * 31);
      norm += amp;
      amp *= 0.5;
      freq *= 2.03;
    }
    return sum / norm;
  }

  // Ridged multifractal noise (for mountains, canyons, solar filaments)
  function ridged3(x, y, z, octaves, seed) {
    let sum = 0;
    let amp = 0.5;
    let freq = 1;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      const n = 1 - Math.abs(noise3(x * freq, y * freq, z * freq, seed + i * 29) * 2 - 1);
      sum += amp * n * n;
      norm += amp;
      amp *= 0.5;
      freq *= 2.07;
    }
    return sum / norm;
  }

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp01((x - edge0) / (edge1 - edge0));
    return t * t * (3 - 2 * t);
  }

  function mix(a, b, t) {
    return a + (b - a) * t;
  }

  function mixRGB(c1, c2, t) {
    const k = clamp01(t);
    return [
      c1[0] + (c2[0] - c1[0]) * k,
      c1[1] + (c2[1] - c1[1]) * k,
      c1[2] + (c2[2] - c1[2]) * k
    ];
  }

  function sampleRamp(stops, t) {
    const x = clamp01(t);
    for (let i = 0; i < stops.length - 1; i++) {
      const a = stops[i];
      const b = stops[i + 1];
      if (x <= b[0]) {
        const local = (x - a[0]) / Math.max(b[0] - a[0], 1e-6);
        return mixRGB(a[1], b[1], local);
      }
    }
    return stops[stops.length - 1][1];
  }

  function createCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function canvasToTexture(canvas, { srgb = true, anisotropy = 4 } = {}) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = anisotropy;
    if (srgb) {
      tex.encoding = THREE.sRGBEncoding;
    }
    tex.needsUpdate = true;
    return tex;
  }

  // Generate uniform random 3D crater descriptors on the unit sphere
  function buildCraterField(count, minR, maxR, seed, rayRatio = 0.14) {
    const craters = [];
    for (let i = 0; i < count; i++) {
      const u = hash1(i * 4 + 1, seed);
      const v = hash1(i * 4 + 2, seed);
      const theta = u * Math.PI * 2;
      const cosPhi = 2 * v - 1;
      const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
      const nx = sinPhi * Math.cos(theta);
      const ny = cosPhi;
      const nz = sinPhi * Math.sin(theta);
      // Power-law distribution: many small craters, few large basins
      const sizeT = Math.pow(hash1(i * 4 + 3, seed), 2.3);
      const radius = mix(minR, maxR, sizeT);
      const hasRays = hash1(i * 4 + 4, seed) < rayRatio && radius > mix(minR, maxR, 0.28);
      craters.push({ nx, ny, nz, r: radius, invR: 1 / radius, hasRays, phase: i * 1.73 });
    }
    return craters;
  }

  // Evaluate crater relief (height delta + ejecta brightness) at unit-sphere point (nx, ny, nz)
  function evalCraters(nx, ny, nz, craters) {
    let heightDelta = 0;
    let ejecta = 0;
    for (let i = 0; i < craters.length; i++) {
      const c = craters[i];
      const dot = nx * c.nx + ny * c.ny + nz * c.nz;
      // Fast angular bounding reject (chord distance^2 = 2 - 2*dot)
      const maxChord = c.hasRays ? c.r * 3.2 : c.r * 1.45;
      const distSq = 2 - 2 * dot;
      if (distSq > maxChord * maxChord) continue;

      const d = Math.sqrt(Math.max(0, distSq)) * c.invR;
      if (d < 1.38) {
        if (d < 0.78) {
          // Recessed bowl + optional central peak on larger craters
          const bowl = (d / 0.78) * (d / 0.78) - 1;
          heightDelta += bowl * 0.42;
          if (c.r > 0.14 && d < 0.22) {
            heightDelta += (1 - d / 0.22) * 0.16;
          }
        } else {
          // Crisp raised rim sloping smoothly outward
          const rim = Math.exp(-Math.pow((d - 0.94) / 0.17, 2));
          heightDelta += rim * 0.24;
          ejecta += rim * 0.28;
        }
      }
      if (c.hasRays && d >= 0.85 && d < 3.1) {
        // Subtle radial ejecta rays around young impact craters
        const angle = Math.atan2(ny - c.ny, nx - c.nx + (nz - c.nz) * 0.7);
        const spoke = 0.5 + 0.5 * Math.sin(angle * 9 + c.phase) * Math.cos(angle * 5 - c.phase * 0.6);
        const fade = (1 - (d - 0.85) / 2.25);
        ejecta += Math.pow(spoke, 3) * fade * fade * 0.32;
      }
    }
    return { heightDelta, ejecta };
  }

  // Helper to iterate over equirectangular canvas and fill albedo (+ optional bump & roughness)
  function renderSphericalMaps(w, h, opts, pixelFn) {
    const albedoCanvas = createCanvas(w, h);
    const albedoCtx = albedoCanvas.getContext('2d');
    const albedoImg = albedoCtx.createImageData(w, h);
    const aData = albedoImg.data;

    let bumpCanvas, bumpCtx, bumpImg, bData;
    if (opts.bump) {
      bumpCanvas = createCanvas(w, h);
      bumpCtx = bumpCanvas.getContext('2d');
      bumpImg = bumpCtx.createImageData(w, h);
      bData = bumpImg.data;
    }

    let roughCanvas, roughCtx, roughImg, rData;
    if (opts.roughness) {
      roughCanvas = createCanvas(w, h);
      roughCtx = roughCanvas.getContext('2d');
      roughImg = roughCtx.createImageData(w, h);
      rData = roughImg.data;
    }

    const out = { r: 0, g: 0, b: 0, a: 255, bump: 128, rough: 210 };

    // Precompute cos/sin for longitude to accelerate inner loop
    const cosLon = new Float32Array(w);
    const sinLon = new Float32Array(w);
    for (let x = 0; x < w; x++) {
      const lon = (x / w) * Math.PI * 2 - Math.PI;
      cosLon[x] = Math.cos(lon);
      sinLon[x] = Math.sin(lon);
    }

    for (let y = 0; y < h; y++) {
      const v = (y + 0.5) / h;
      const lat = (0.5 - v) * Math.PI; // +PI/2 North Pole -> -PI/2 South Pole
      const cosLat = Math.cos(lat);
      const ny = Math.sin(lat);

      for (let x = 0; x < w; x++) {
        const nx = cosLat * cosLon[x];
        const nz = cosLat * sinLon[x];
        const u = x / w;

        pixelFn(nx, ny, nz, u, v, lat, out);

        const idx = (y * w + x) * 4;
        aData[idx] = out.r < 0 ? 0 : out.r > 255 ? 255 : out.r;
        aData[idx + 1] = out.g < 0 ? 0 : out.g > 255 ? 255 : out.g;
        aData[idx + 2] = out.b < 0 ? 0 : out.b > 255 ? 255 : out.b;
        aData[idx + 3] = out.a;

        if (bData) {
          const bv = out.bump < 0 ? 0 : out.bump > 255 ? 255 : out.bump;
          bData[idx] = bData[idx + 1] = bData[idx + 2] = bv;
          bData[idx + 3] = 255;
        }
        if (rData) {
          const rv = out.rough < 0 ? 0 : out.rough > 255 ? 255 : out.rough;
          rData[idx] = rData[idx + 1] = rData[idx + 2] = rv;
          rData[idx + 3] = 255;
        }
      }
    }

    albedoCtx.putImageData(albedoImg, 0, 0);
    const result = {
      map: canvasToTexture(albedoCanvas, { srgb: true, anisotropy: opts.anisotropy || 4 })
    };
    if (bumpCtx) {
      bumpCtx.putImageData(bumpImg, 0, 0);
      result.bumpMap = canvasToTexture(bumpCanvas, { srgb: false, anisotropy: opts.anisotropy || 4 });
    }
    if (roughCtx) {
      roughCtx.putImageData(roughImg, 0, 0);
      result.roughnessMap = canvasToTexture(roughCanvas, { srgb: false, anisotropy: opts.anisotropy || 4 });
    }
    return result;
  }

  /* -------------------------------------------------------------------------
   * 1. SUN — Turbulent Convective Plasma, Filaments & Sunspot Groups
   * ------------------------------------------------------------------------- */
  function buildSunMaps(anisotropy) {
    const sunRamp = [
      [0.0, [95, 22, 0]],     // Sunspot umbra
      [0.18, [186, 58, 4]],   // Sunspot penumbra / dark intergranular lanes
      [0.42, [238, 120, 8]],  // Orange photosphere
      [0.68, [252, 184, 34]], // Golden convective cells
      [0.88, [255, 228, 118]],// Hot bright granules
      [1.0, [255, 250, 214]]  // Active bright faculae
    ];

    // Active sunspot coordinates on the unit sphere (equatorial active belts)
    const spots = [
      { nx: 0.72, ny: 0.16, nz: 0.67, r: 0.16 },
      { nx: 0.66, ny: 0.21, nz: 0.72, r: 0.085 },
      { nx: -0.58, ny: -0.18, nz: 0.79, r: 0.19 },
      { nx: -0.65, ny: -0.12, nz: 0.75, r: 0.09 },
      { nx: -0.18, ny: 0.24, nz: -0.95, r: 0.14 },
      { nx: 0.88, ny: -0.22, nz: -0.42, r: 0.12 }
    ];

    return renderSphericalMaps(512, 256, { bump: false, anisotropy }, (nx, ny, nz, u, v, lat, out) => {
      // Domain-warped convective granulation + glowing magnetic filaments
      const wx = fbm3(nx * 3.5 + 1.3, ny * 3.5, nz * 3.5, 3, 11) - 0.5;
      const wy = fbm3(nx * 3.5, ny * 3.5 + 2.7, nz * 3.5, 3, 19) - 0.5;
      const wz = fbm3(nx * 3.5, ny * 3.5, nz * 3.5 + 4.1, 3, 27) - 0.5;

      const granules = fbm3((nx + wx * 0.45) * 10, (ny + wy * 0.45) * 10, (nz + wz * 0.45) * 10, 4, 37);
      const filaments = ridged3((nx + wx * 0.6) * 5.2, (ny + wy * 0.6) * 5.2, (nz + wz * 0.6) * 5.2, 3, 47);
      const macro = fbm3(nx * 2.4, ny * 2.4, nz * 2.4, 2, 53);

      let heat = 0.44 + granules * 0.4 + filaments * 0.22 + (macro - 0.5) * 0.16;

      // Carve active sunspot umbra + bright faculae ring around each spot
      for (let i = 0; i < spots.length; i++) {
        const s = spots[i];
        const dot = nx * s.nx + ny * s.ny + nz * s.nz;
        const dSq = 2 - 2 * dot;
        if (dSq < s.r * s.r * 3.2) {
          const d = Math.sqrt(Math.max(0, dSq)) / s.r;
          const jitter = (granules - 0.5) * 0.28;
          const dj = d + jitter;
          if (dj < 0.95) {
            heat -= (1 - smoothstep(0.25, 0.95, dj)) * 0.72;
          } else if (dj < 1.55) {
            heat += Math.sin(((dj - 0.95) / 0.6) * Math.PI) * 0.18;
          }
        }
      }

      const rgb = sampleRamp(sunRamp, heat);
      out.r = rgb[0];
      out.g = rgb[1];
      out.b = rgb[2];
    });
  }

  function createSunGlowTexture() {
    const size = 256;
    const c = createCanvas(size, size);
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.14, size / 2, size / 2, size * 0.5);
    g.addColorStop(0, 'rgba(255, 224, 118, 0.75)');
    g.addColorStop(0.26, 'rgba(252, 168, 30, 0.36)');
    g.addColorStop(0.58, 'rgba(235, 110, 10, 0.11)');
    g.addColorStop(1, 'rgba(235, 100, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    return canvasToTexture(c, { srgb: true });
  }

  /* -------------------------------------------------------------------------
   * 2. MERCURY — Silicate Regolith, Caloris Basins & High-Relief Craters
   * ------------------------------------------------------------------------- */
  function buildMercuryMaps(anisotropy) {
    const craters = buildCraterField(75, 0.055, 0.32, 101, 0.18);
    const ramp = [
      [0.0, [74, 71, 68]],
      [0.35, [118, 114, 109]],
      [0.68, [154, 149, 142]],
      [1.0, [196, 192, 185]]
    ];

    return renderSphericalMaps(512, 256, { bump: true, anisotropy }, (nx, ny, nz, u, v, lat, out) => {
      const base = fbm3(nx * 4.2, ny * 4.2, nz * 4.2, 4, 109);
      const micro = fbm3(nx * 16, ny * 16, nz * 16, 3, 127);
      const { heightDelta, ejecta } = evalCraters(nx, ny, nz, craters);

      const hVal = clamp01(0.5 + (base - 0.5) * 0.45 + (micro - 0.5) * 0.18 + heightDelta * 0.72);
      const shade = clamp01(base * 0.65 + micro * 0.2 + heightDelta * 0.28 + ejecta * 0.52);
      const rgb = sampleRamp(ramp, shade);
      out.r = rgb[0];
      out.g = rgb[1];
      out.b = rgb[2];
      out.bump = hVal * 255;
    });
  }

  /* -------------------------------------------------------------------------
   * 3. VENUS — Turbulent Sulfuric Cloud Decks & Equatorial Chevron Flows
   * ------------------------------------------------------------------------- */
  function buildVenusMaps(anisotropy) {
    const ramp = [
      [0.0, [156, 112, 54]],
      [0.3, [196, 152, 86]],
      [0.58, [224, 188, 124]],
      [0.82, [240, 214, 160]],
      [1.0, [248, 232, 192]]
    ];

    return renderSphericalMaps(512, 256, { bump: true, anisotropy }, (nx, ny, nz, u, v, lat, out) => {
      const absLat = Math.abs(ny);
      // Super-rotating chevron wave offset along longitude near equator
      const chevron = (1 - absLat * absLat) * 0.85;
      const sx = nx * Math.cos(chevron) - nz * Math.sin(chevron);
      const sz = nx * Math.sin(chevron) + nz * Math.cos(chevron);

      const warp = fbm3(sx * 2.6, ny * 4.5, sz * 2.6, 3, 211) - 0.5;
      const bands = fbm3(sx * 1.9 + warp * 1.1, ny * 7.8 + warp * 0.7, sz * 1.9 - warp * 0.9, 4, 223);
      const fine = fbm3(sx * 6.5, ny * 14, sz * 6.5, 3, 239);

      // Subtle darker polar collar + brighter equatorial cloud tops
      const latShade = mix(0.62, 0.28, smoothstep(0.55, 0.96, absLat));
      const t = clamp01(latShade * 0.45 + bands * 0.58 + (fine - 0.5) * 0.18);
      const rgb = sampleRamp(ramp, t);
      out.r = rgb[0];
      out.g = rgb[1];
      out.b = rgb[2];
      out.bump = (0.5 + (bands - 0.5) * 0.55 + (fine - 0.5) * 0.25) * 255;
    });
  }

  /* -------------------------------------------------------------------------
   * 4. EARTH — Realistic Continents, Bathymetry, Biomes, Bump, Roughness &
   *    Separate 3D Swirling Cloud Sphere!
   * ------------------------------------------------------------------------- */
  // Macro continental lobes defined in (lonDeg, latDeg, radLonDeg, radLatDeg, weight)
  // Combined with high-frequency 3D spherical fractal coastline noise
  const EARTH_LOBES = [
    // North America
    [-108, 52, 28, 16, 1.05], [-98, 38, 22, 14, 1.0], [-102, 22, 11, 9, 0.85], [-148, 64, 14, 7, 0.92],
    // Greenland
    [-42, 72, 14, 9, 0.95],
    // South America
    [-64, -4, 15, 14, 1.0], [-56, -18, 14, 14, 1.0], [-66, -38, 9, 14, 0.92],
    // Europe
    [14, 50, 20, 10, 0.96], [22, 62, 14, 8, 0.9], [-4, 41, 8, 6, 0.85],
    // Africa
    [12, 20, 24, 13, 1.06], [24, 2, 16, 14, 1.02], [24, -18, 12, 14, 0.98], [46, -19, 4.5, 6, 0.82],
    // Asia
    [68, 56, 36, 14, 1.08], [108, 58, 32, 13, 1.04], [94, 36, 28, 14, 1.06],
    [46, 26, 13, 9, 0.94], [78, 20, 10, 11, 0.92], [104, 16, 11, 10, 0.88], [138, 36, 6, 7, 0.82],
    // Indonesia / Maritime SE Asia
    [114, -2, 12, 5, 0.72],
    // Australia
    [134, -25, 18, 11, 1.02],
    // Antarctica
    [0, -84, 180, 11, 1.15]
  ];

  function buildEarthMaps(anisotropy) {
    const w = 768;
    const h = 384;

    const surface = renderSphericalMaps(w, h, { bump: true, roughness: true, anisotropy }, (nx, ny, nz, u, v, lat, out) => {
      const lonDeg = (u - 0.5) * 360;
      const latDeg = lat * (180 / Math.PI);

      // Accumulate macro continent field
      let continent = 0;
      for (let i = 0; i < EARTH_LOBES.length; i++) {
        const [cLon, cLat, rLon, rLat, weight] = EARTH_LOBES[i];
        let dLon = Math.abs(lonDeg - cLon);
        if (dLon > 180) dLon = 360 - dLon;
        const dLat = latDeg - cLat;
        const dist2 = (dLon * dLon) / (rLon * rLon) + (dLat * dLat) / (rLat * rLat);
        if (dist2 < 2.4) {
          const val = Math.exp(-dist2 * 1.45) * weight;
          if (val > continent) continent = val;
        }
      }

      // 3D fractal coastline & mountain topography
      const coastNoise = fbm3(nx * 5.2, ny * 5.2, nz * 5.2, 4, 307);
      const detailNoise = fbm3(nx * 16, ny * 16, nz * 16, 3, 331);
      const mountain = ridged3(nx * 8.5, ny * 8.5, nz * 8.5, 4, 353);

      const elevation = continent + (coastNoise - 0.48) * 0.46 + (detailNoise - 0.5) * 0.14;
      const seaLevel = 0.44;
      const absLat = Math.abs(ny);

      if (elevation < seaLevel) {
        // Ocean bathymetry: deep ocean -> bright turquoise coastal shelf
        const depth = clamp01((seaLevel - elevation) / 0.42);
        const shelf = 1 - smoothstep(0.0, 0.24, depth);
        let col = mixRGB([20, 96, 168], [10, 42, 94], smoothstep(0.08, 0.85, depth));
        col = mixRGB(col, [34, 148, 176], shelf * 0.55);

        // Arctic sea ice cap near high northern latitude
        const seaIce = smoothstep(0.91, 0.96, absLat + (coastNoise - 0.5) * 0.08);
        col = mixRGB(col, [228, 240, 250], seaIce);

        out.r = col[0];
        out.g = col[1];
        out.b = col[2];
        out.bump = 110;
        // Shiny oceans (low roughness) vs matte sea ice
        out.rough = mix(76, 215, seaIce);
      } else {
        // Land biomes: rainforest, temperate green, arid desert belts, alpine peaks, polar snow
        const landH = clamp01((elevation - seaLevel) / 0.55);
        const moisture = fbm3(nx * 3.4 + 3.1, ny * 3.4 - 1.2, nz * 3.4, 3, 379);

        // Subtropical desert belt around 15°–32° latitude (Sahara, Arabia, Outback, SW US)
        const desertBelt = Math.exp(-Math.pow((Math.abs(latDeg) - 24) / 11, 2));
        const aridity = clamp01(desertBelt * 0.92 + (0.52 - moisture) * 0.85);

        const lushForest = [32, 92, 46];
        const temperate = [66, 122, 58];
        const savanna = [126, 138, 72];
        const desert = [198, 168, 112];
        const redDesert = [178, 130, 82];
        const alpineRock = [122, 114, 104];
        const snow = [236, 244, 250];

        let col = mixRGB(lushForest, temperate, smoothstep(0.15, 0.55, absLat));
        col = mixRGB(col, savanna, smoothstep(0.32, 0.58, aridity));
        const sandCol = mixRGB(desert, redDesert, detailNoise);
        col = mixRGB(col, sandCol, smoothstep(0.52, 0.78, aridity));

        // Mountain ridges & high elevation rock/snow
        const peak = clamp01(landH * 0.65 + mountain * 0.68 - 0.35);
        col = mixRGB(col, alpineRock, smoothstep(0.38, 0.72, peak));
        col = mixRGB(col, snow, smoothstep(0.68, 0.88, peak));

        // Polar ice caps (Antarctica & Greenland / Arctic tundra)
        const polarIce = smoothstep(0.76, 0.89, absLat + (coastNoise - 0.5) * 0.14);
        col = mixRGB(col, snow, polarIce);

        out.r = col[0];
        out.g = col[1];
        out.b = col[2];
        out.bump = clamp01(0.46 + landH * 0.25 + mountain * 0.35) * 255;
        out.rough = 228; // Matte continents
      }
    });

    // Separate swirling semi-transparent 3D cloud deck sphere
    const cloudCanvas = createCanvas(512, 256);
    const cloudCtx = cloudCanvas.getContext('2d');
    const cloudImg = cloudCtx.createImageData(512, 256);
    const cData = cloudImg.data;

    for (let y = 0; y < 256; y++) {
      const lat = (0.5 - (y + 0.5) / 256) * Math.PI;
      const cosLat = Math.cos(lat);
      const ny = Math.sin(lat);
      for (let x = 0; x < 512; x++) {
        const lon = (x / 512) * Math.PI * 2 - Math.PI;
        const nx = cosLat * Math.cos(lon);
        const nz = cosLat * Math.sin(lon);

        // Domain-warped cyclonic trade-wind cloud streaks
        const wx = fbm3(nx * 2.8 + 4.1, ny * 2.8, nz * 2.8, 3, 401) - 0.5;
        const wz = fbm3(nx * 2.8, ny * 2.8 + 1.9, nz * 2.8, 3, 419) - 0.5;
        const c1 = fbm3((nx + wx * 0.9) * 4.4, ny * 5.6, (nz + wz * 0.9) * 4.4, 4, 433);
        const c2 = fbm3(nx * 11, ny * 11, nz * 11, 2, 449);

        const density = smoothstep(0.48, 0.77, c1 * 0.82 + c2 * 0.22);
        const idx = (y * 512 + x) * 4;
        cData[idx] = 250;
        cData[idx + 1] = 252;
        cData[idx + 2] = 255;
        cData[idx + 3] = Math.round(density * 220);
      }
    }
    cloudCtx.putImageData(cloudImg, 0, 0);
    surface.cloudMap = canvasToTexture(cloudCanvas, { srgb: true, anisotropy });
    return surface;
  }

  /* -------------------------------------------------------------------------
   * 5. MOON — Lunar Highlands, Basaltic Maria, Rayed Impact Craters & Relief
   * ------------------------------------------------------------------------- */
  function buildMoonMaps(anisotropy) {
    const craters = buildCraterField(85, 0.045, 0.28, 503, 0.22);
    const mariaCenters = [
      { nx: 0.35, ny: 0.28, nz: 0.89, r: 0.45 },  // Mare Imbrium / Oceanus Procellarum
      { nx: -0.25, ny: 0.14, nz: 0.96, r: 0.38 }, // Mare Serenitatis / Tranquillitatis
      { nx: 0.1, ny: -0.22, nz: 0.97, r: 0.32 },  // Mare Nubium
      { nx: -0.52, ny: 0.3, nz: 0.8, r: 0.24 }    // Mare Crisium
    ];
    const ramp = [
      [0.0, [82, 82, 88]],
      [0.35, [132, 131, 134]],
      [0.7, [182, 180, 176]],
      [1.0, [224, 222, 218]]
    ];

    return renderSphericalMaps(512, 256, { bump: true, anisotropy }, (nx, ny, nz, u, v, lat, out) => {
      const highland = fbm3(nx * 4.5, ny * 4.5, nz * 4.5, 4, 521);
      const grit = fbm3(nx * 18, ny * 18, nz * 18, 2, 541);
      let maria = 0;
      for (let i = 0; i < mariaCenters.length; i++) {
        const m = mariaCenters[i];
        const dSq = 2 - 2 * (nx * m.nx + ny * m.ny + nz * m.nz);
        const f = Math.exp(-dSq / (m.r * m.r));
        if (f > maria) maria = f;
      }
      const mariaMask = smoothstep(0.32, 0.68, maria + (highland - 0.5) * 0.38);

      const { heightDelta, ejecta } = evalCraters(nx, ny, nz, craters);
      const albedo = clamp01(mix(0.68, 0.22, mariaMask) + (highland - 0.5) * 0.28 + (grit - 0.5) * 0.14 + heightDelta * 0.25 + ejecta * 0.58);
      const rgb = sampleRamp(ramp, albedo);

      out.r = rgb[0];
      out.g = rgb[1];
      out.b = rgb[2];
      out.bump = clamp01(0.52 - mariaMask * 0.12 + (grit - 0.5) * 0.18 + heightDelta * 0.78) * 255;
    });
  }

  /* -------------------------------------------------------------------------
   * 6. MARS — Rusty Regolith, Dark Basaltic Plains, Valles Marineris & Polar Caps
   * ------------------------------------------------------------------------- */
  function buildMarsMaps(anisotropy) {
    const craters = buildCraterField(45, 0.04, 0.22, 601, 0.05);
    const ramp = [
      [0.0, [88, 34, 18]],    // Deep canyon / dark Syrtis Major basalt
      [0.28, [146, 58, 28]],  // Dark rust plains
      [0.58, [196, 88, 42]],  // Classic ochre-terracotta
      [0.82, [224, 126, 68]], // Bright dusty Tharsis/Arabia highlands
      [1.0, [242, 168, 114]]  // Dusty sunlit ridges
    ];

    return renderSphericalMaps(512, 256, { bump: true, anisotropy }, (nx, ny, nz, u, v, lat, out) => {
      const macro = fbm3(nx * 2.8, ny * 2.8, nz * 2.8, 4, 613);
      const fine = fbm3(nx * 14, ny * 14, nz * 14, 3, 631);
      const ridge = ridged3(nx * 6.2, ny * 6.2, nz * 6.2, 3, 647);
      const { heightDelta } = evalCraters(nx, ny, nz, craters);

      // Valles Marineris equatorial rift scar
      const lonDeg = (u - 0.5) * 360;
      const latDeg = lat * (180 / Math.PI);
      const canyonPath = -11 + Math.sin(lonDeg * 0.08) * 3.5;
      const inCanyonLon = smoothstep(-98, -78, lonDeg) * (1 - smoothstep(-32, -16, lonDeg));
      const canyon = inCanyonLon * Math.exp(-Math.pow((latDeg - canyonPath) / 3.2, 2));

      // Olympus Mons volcanic plateau
      const dOly = Math.hypot((lonDeg + 133) * 0.7, latDeg - 18.5);
      const olympus = Math.exp(-(dOly * dOly) / 85) * 0.45;

      const t = clamp01(0.28 + macro * 0.62 + (fine - 0.5) * 0.22 - canyon * 0.42 + olympus * 0.2 + heightDelta * 0.2);
      let rgb = sampleRamp(ramp, t);

      // Irregular fractal white CO2/water polar ice caps
      const absLat = Math.abs(ny);
      const capThreshold = ny > 0 ? 0.91 : 0.925;
      const iceMask = smoothstep(capThreshold, capThreshold + 0.045, absLat + (macro - 0.5) * 0.06);
      rgb = mixRGB(rgb, [244, 238, 232], iceMask);

      out.r = rgb[0];
      out.g = rgb[1];
      out.b = rgb[2];
      out.bump = clamp01(0.5 + (macro - 0.5) * 0.3 + (ridge - 0.5) * 0.25 + heightDelta * 0.55 - canyon * 0.45 + olympus * 0.45) * 255;
    });
  }

  /* -------------------------------------------------------------------------
   * 7. JUPITER — Turbulent Zonal Jet Streams, Festoons & Great Red Spot
   * ------------------------------------------------------------------------- */
  function buildJupiterMaps(anisotropy) {
    const bandProfile = [
      [0.0, [118, 104, 92]],   // North polar hood
      [0.12, [196, 174, 146]],
      [0.2, [154, 92, 54]],    // North Temperate Belt
      [0.28, [226, 206, 176]], // North Tropical Zone
      [0.37, [166, 86, 46]],   // North Equatorial Belt
      [0.48, [238, 222, 198]], // Equatorial Zone (bright creamy ivory)
      [0.59, [172, 84, 44]],   // South Equatorial Belt
      [0.68, [224, 202, 174]], // South Tropical Zone
      [0.77, [148, 94, 62]],   // South Temperate Belt
      [0.87, [192, 168, 142]],
      [1.0, [112, 98, 86]]     // South polar hood
    ];

    const w = 768;
    const h = 384;
    return renderSphericalMaps(w, h, { bump: true, anisotropy }, (nx, ny, nz, u, v, lat, out) => {
      // Multi-scale domain-warped turbulent zonal shear
      const shear = fbm3(nx * 4.0, ny * 9.0, nz * 4.0, 4, 701) - 0.5;
      const eddies = fbm3((nx + shear * 0.65) * 8.5, ny * 18, (nz - shear * 0.65) * 8.5, 3, 719) - 0.5;
      const festoon = ridged3(nx * 6.5, ny * 14, nz * 6.5, 3, 733) - 0.5;

      // Latitude coordinate distorted smoothly by zonal turbulence
      const bandCoord = clamp01(v + shear * 0.055 + eddies * 0.024);
      let rgb = sampleRamp(bandProfile, bandCoord);

      // Subtle bluish-slate equatorial festoon wisps & storm contrast
      const detail = (eddies * 0.7 + festoon * 0.35) * 28;
      rgb = [rgb[0] + detail, rgb[1] + detail * 0.9, rgb[2] + detail * 0.78];

      // Iconic Great Red Spot at ~22°S (v ≈ 0.62, lon ≈ 35°)
      const lonDeg = (u - 0.5) * 360;
      const latDeg = lat * (180 / Math.PI);
      let dLon = lonDeg - 35;
      if (dLon > 180) dLon -= 360;
      if (dLon < -180) dLon += 360;
      const dLat = latDeg + 22;

      const rx = 18.5;
      const ry = 9.2;
      const gd = Math.hypot(dLon / rx, dLat / ry);
      if (gd < 1.55) {
        // Swirl angle inside anticyclonic vortex
        const ang = Math.atan2(dLat / ry, dLon / rx);
        const swirl = 0.5 + 0.5 * Math.sin(ang * 2 + (1.4 - gd) * 8 + eddies * 5);
        if (gd < 1.0) {
          const coreT = smoothstep(0.0, 0.95, gd);
          const eyeCol = [184, 58, 30];
          const midCol = [214, 92, 48];
          const rimCol = [230, 134, 86];
          let spotCol = mixRGB(eyeCol, midCol, coreT);
          spotCol = mixRGB(spotCol, rimCol, swirl * 0.45 * coreT);
          const blend = 1 - smoothstep(0.75, 1.02, gd);
          rgb = mixRGB(rgb, spotCol, blend);
        } else {
          // Pale cream collar carved in the South Equatorial Belt
          const collar = Math.sin(((gd - 1.0) / 0.55) * Math.PI) * 0.55;
          rgb = mixRGB(rgb, [238, 224, 202], collar);
        }
      }

      out.r = rgb[0];
      out.g = rgb[1];
      out.b = rgb[2];
      out.bump = clamp01(0.5 + eddies * 0.45 + shear * 0.3) * 255;
    });
  }

  /* -------------------------------------------------------------------------
   * 8. SATURN — Silky Golden Bands, Polar Tint & 1024px Micro-Ringlet Disk
   * ------------------------------------------------------------------------- */
  function buildSaturnMaps(anisotropy) {
    const bandProfile = [
      [0.0, [132, 136, 128]],  // Cool greyish-olive north polar hexagon region
      [0.14, [182, 162, 118]],
      [0.28, [218, 196, 146]],
      [0.42, [232, 212, 164]], // Luminous pale-gold equatorial belt
      [0.54, [202, 174, 118]],
      [0.68, [224, 202, 150]],
      [0.82, [186, 160, 112]],
      [1.0, [138, 124, 96]]
    ];

    const surface = renderSphericalMaps(512, 256, { bump: true, anisotropy }, (nx, ny, nz, u, v, lat, out) => {
      const drift = fbm3(nx * 3.0, ny * 11, nz * 3.0, 3, 809) - 0.5;
      const micro = fbm3(nx * 9.0, ny * 22, nz * 9.0, 2, 823) - 0.5;
      const coord = clamp01(v + drift * 0.025);
      const rgb = sampleRamp(bandProfile, coord);
      const mod = (drift * 0.6 + micro * 0.4) * 16;

      out.r = rgb[0] + mod;
      out.g = rgb[1] + mod * 0.92;
      out.b = rgb[2] + mod * 0.8;
      out.bump = clamp01(0.5 + drift * 0.25 + micro * 0.15) * 255;
    });

    // Ultra-crisp 1024x1024 Saturn multi-ringlet disk (C ring, B ring, Cassini Division, A ring, Encke Gap, F ring)
    const size = 1024;
    const c = createCanvas(size, size);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const d = img.data;
    const half = size / 2;

    for (let y = 0; y < size; y++) {
      const dy = (y + 0.5 - half) / half;
      for (let x = 0; x < size; x++) {
        const dx = (x + 0.5 - half) / half;
        const r = Math.hypot(dx, dy);
        const idx = (y * size + x) * 4;

        if (r < 0.54 || r > 0.985) {
          d[idx + 3] = 0;
          continue;
        }

        // High-frequency radial ringlets
        const ringlet1 = 0.5 + 0.5 * Math.sin(r * 290);
        const ringlet2 = 0.5 + 0.5 * Math.sin(r * 640 + 1.4);
        const ringlet3 = 0.5 + 0.5 * Math.sin(r * 130 + 0.7);
        const grain = ringlet1 * 0.45 + ringlet2 * 0.3 + ringlet3 * 0.25;

        let alpha = 0;
        let col = [212, 192, 148];

        if (r < 0.615) {
          // Inner translucent dusky C (Crepe) ring
          const t = smoothstep(0.54, 0.56, r);
          alpha = t * (0.2 + grain * 0.2);
          col = mixRGB([148, 134, 112], [178, 160, 128], grain);
        } else if (r < 0.768) {
          // Bright dense B ring with rich radial structure
          alpha = 0.72 + grain * 0.24;
          col = mixRGB([196, 174, 130], [238, 224, 188], grain);
        } else if (r < 0.804) {
          // Crisp dark Cassini Division gap
          alpha = 0.05 + grain * 0.05;
          col = [72, 64, 52];
        } else if (r < 0.946) {
          // Outer A ring with delicate Encke Gap at r ≈ 0.916
          const encke = 1 - Math.exp(-Math.pow((r - 0.916) / 0.0045, 2));
          alpha = (0.52 + grain * 0.24) * encke;
          col = mixRGB([176, 158, 124], [220, 204, 168], grain);
        } else if (r > 0.962 && r < 0.976) {
          // Delicate narrow outer F ring
          const fProf = Math.exp(-Math.pow((r - 0.969) / 0.0038, 2));
          alpha = fProf * 0.58;
          col = [228, 214, 180];
        }

        d[idx] = col[0];
        d[idx + 1] = col[1];
        d[idx + 2] = col[2];
        d[idx + 3] = Math.round(clamp01(alpha) * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
    surface.ringMap = canvasToTexture(c, { srgb: true, anisotropy });
    return surface;
  }

  /* -------------------------------------------------------------------------
   * 9. URANUS — Silky Ice-Cyan Methane Atmosphere & Polar Brightening Hood
   * ------------------------------------------------------------------------- */
  function buildUranusMaps(anisotropy) {
    const ramp = [
      [0.0, [64, 172, 192]],
      [0.4, [104, 206, 220]],
      [0.75, [146, 228, 238]],
      [1.0, [188, 242, 248]]
    ];

    return renderSphericalMaps(512, 256, { bump: false, anisotropy }, (nx, ny, nz, u, v, lat, out) => {
      const band = fbm3(nx * 2.2, ny * 7.5, nz * 2.2, 3, 907) - 0.5;
      const wisp = fbm3(nx * 6.0, ny * 12, nz * 6.0, 2, 919) - 0.5;
      // Subtle asymmetric bright polar hood (as observed by Voyager 2 & Hubble)
      const hood = smoothstep(0.35, 0.95, ny) * 0.34;
      const t = clamp01(0.42 + hood + band * 0.24 + wisp * 0.09);
      const rgb = sampleRamp(ramp, t);
      out.r = rgb[0];
      out.g = rgb[1];
      out.b = rgb[2];
    });
  }

  /* -------------------------------------------------------------------------
   * 10. NEPTUNE — Deep Cobalt-Azure Bands, Cirrus Streaks & Great Dark Spot
   * ------------------------------------------------------------------------- */
  function buildNeptuneMaps(anisotropy) {
    const ramp = [
      [0.0, [16, 40, 128]],
      [0.32, [28, 68, 182]],
      [0.65, [48, 102, 222]],
      [0.88, [96, 152, 242]],
      [1.0, [202, 228, 255]]
    ];

    return renderSphericalMaps(512, 256, { bump: true, anisotropy }, (nx, ny, nz, u, v, lat, out) => {
      const warp = fbm3(nx * 3.0, ny * 7.0, nz * 3.0, 3, 1009) - 0.5;
      const bands = fbm3((nx + warp * 0.5) * 2.8, ny * 10 + warp * 0.6, (nz - warp * 0.5) * 2.8, 4, 1021);
      const streak = ridged3((nx + warp * 0.8) * 5.2, ny * 18, (nz + warp * 0.8) * 5.2, 3, 1039);

      // High-altitude bright methane cirrus wisps
      const cirrus = smoothstep(0.76, 0.93, streak * 0.72 + bands * 0.35) * 0.65;

      let t = clamp01(0.24 + bands * 0.48 + cirrus);

      // Great Dark Spot at ~20°S with bright companion methane cloud rim
      const lonDeg = (u - 0.5) * 360;
      const latDeg = lat * (180 / Math.PI);
      let dLon = lonDeg + 42;
      if (dLon > 180) dLon -= 360;
      if (dLon < -180) dLon += 360;
      const dLat = latDeg + 20;
      const gd = Math.hypot(dLon / 16, dLat / 8.5);
      if (gd < 1.35) {
        if (gd < 1.0) {
          t -= (1 - smoothstep(0.35, 1.0, gd)) * 0.34;
        }
        // Bright white companion cloud along southern edge of Dark Spot
        const comp = Math.exp(-Math.pow((dLon + 4) / 10, 2) - Math.pow((dLat + 7) / 3.5, 2));
        t += comp * 0.52;
      }

      const rgb = sampleRamp(ramp, t);
      out.r = rgb[0];
      out.g = rgb[1];
      out.b = rgb[2];
      out.bump = clamp01(0.5 + (bands - 0.5) * 0.3 + cirrus * 0.4) * 255;
    });
  }

  /* -------------------------------------------------------------------------
   * Atmospheric Fresnel Rim Glow (Surface Limb + Feather-Soft Outer Halo)
   * Uses a tight FrontSide limb shader plus a BackSide outer halo that fades
   * smoothly to 0.0 at its outer silhouette so there is never a hard edge.
   * ------------------------------------------------------------------------- */
  function createAtmosphereMesh(radius, hexColor, intensity = 0.72, power = 3.2) {
    const group = new THREE.Group();
    const color = new THREE.Color(hexColor);

    const sharedUniforms = {
      uColor: { value: color },
      uIntensity: { value: intensity },
      uPower: { value: power },
      uSunPos: { value: new THREE.Vector3(0, 0, 0) }
    };

    // 1. Tight surface limb scattering right on the planet edge
    const innerMat = new THREE.ShaderMaterial({
      uniforms: sharedUniforms,
      vertexShader: `
        varying vec3 vNormalWorld;
        varying vec3 vWorldPos;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPos = worldPosition.xyz;
          vNormalWorld = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * worldPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uIntensity;
        uniform float uPower;
        uniform vec3 uSunPos;
        varying vec3 vNormalWorld;
        varying vec3 vWorldPos;
        void main() {
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          vec3 n = normalize(vNormalWorld);
          float ndv = max(dot(viewDir, n), 0.0);
          float fresnel = pow(1.0 - ndv, uPower + 0.6);
          vec3 sunDir = normalize(uSunPos - vWorldPos);
          float daySide = smoothstep(-0.3, 0.75, dot(n, sunDir));
          float alpha = fresnel * uIntensity * 0.68 * (0.28 + 0.72 * daySide);
          gl_FragColor = vec4(uColor, clamp(alpha, 0.0, 0.85));
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide
    });
    group.add(new THREE.Mesh(new THREE.SphereGeometry(radius * 1.012, 48, 36), innerMat));

    // 2. Soft feathered outer halo (BackSide fades smoothly to 0 at silhouette edge)
    const outerMat = new THREE.ShaderMaterial({
      uniforms: sharedUniforms,
      vertexShader: `
        varying vec3 vNormalWorld;
        varying vec3 vWorldPos;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPos = worldPosition.xyz;
          vNormalWorld = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * worldPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uIntensity;
        uniform vec3 uSunPos;
        varying vec3 vNormalWorld;
        varying vec3 vWorldPos;
        void main() {
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          vec3 n = normalize(vNormalWorld);
          // BackSide: dot(-viewDir, n) is 0 at outer silhouette edge and rises smoothly inward
          float rim = pow(max(dot(-viewDir, n), 0.0), 3.4);
          vec3 sunDir = normalize(uSunPos - vWorldPos);
          float daySide = smoothstep(-0.4, 0.65, dot(n, sunDir));
          float alpha = rim * uIntensity * 1.35 * (0.3 + 0.7 * daySide);
          gl_FragColor = vec4(uColor, clamp(alpha, 0.0, 0.82));
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide
    });
    group.add(new THREE.Mesh(new THREE.SphereGeometry(radius * 1.09, 48, 36), outerMat));

    // Expose shared uniforms reference so theme toggles update both layers together
    group.userData.uniforms = sharedUniforms;
    return group;
  }

  function createPlanetMaps(key, anisotropy = 4) {
    switch (key) {
      case 'sun': return buildSunMaps(anisotropy);
      case 'mercury': return buildMercuryMaps(anisotropy);
      case 'venus': return buildVenusMaps(anisotropy);
      case 'earth': return buildEarthMaps(anisotropy);
      case 'moon': return buildMoonMaps(anisotropy);
      case 'mars': return buildMarsMaps(anisotropy);
      case 'jupiter': return buildJupiterMaps(anisotropy);
      case 'saturn': return buildSaturnMaps(anisotropy);
      case 'uranus': return buildUranusMaps(anisotropy);
      case 'neptune': return buildNeptuneMaps(anisotropy);
      default: return buildMercuryMaps(anisotropy);
    }
  }

  window.SolarTextures = {
    createPlanetMaps,
    createSunGlowTexture,
    createAtmosphereMesh
  };
})();
