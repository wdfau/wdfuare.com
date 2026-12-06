/* Dot Grid background.
   Plain-JS port of React Bits "DotGrid" (https://reactbits.dev/backgrounds/dot-grid,
   source github.com/DavidHDev/react-bits, MIT + Commons Clause). Only the React wrapper was removed. */
(() => {
  'use strict';

  const VERTEX = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec4 aMotion;
layout(location = 2) in vec3 aState;
uniform vec2 uResolution;
uniform float uSize;
uniform float uSwell;
uniform float uStretch;
uniform float uGlow;
out vec2 vLocal;
out vec2 vPoint;
out float vLength;
out float vRadius;
out float vEnergy;
out float vVisibility;
void main() {
  float energy = aState.x;
  float radius = 0.5 * uSize * aState.y * (1.0 + uSwell * energy);
  float speed = length(aMotion.zw);
  float angle = speed > 0.001 ? atan(aMotion.w, aMotion.z) : 0.0;
  float axis = floor(angle / 1.5707963 + 0.5) * 1.5707963;
  angle = axis + (angle - axis) * smoothstep(8.0, 70.0, speed);
  vec2 dir = vec2(cos(angle), sin(angle));
  float halfLength = min(uSize * 2.0, speed * uStretch * 0.02);
  float pad = radius * (1.0 + uGlow * energy * 2.5) + 2.0;
  vec2 local = aCorner * vec2(halfLength + pad, pad);
  vec2 point = aMotion.xy + dir * local.x + vec2(-dir.y, dir.x) * local.y;
  vLocal = local;
  vPoint = point;
  vLength = halfLength;
  vRadius = radius;
  vEnergy = energy;
  vVisibility = aState.z;
  vec2 clip = point / uResolution * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
}`;

  const FRAGMENT = `#version 300 es
precision highp float;
in vec2 vLocal;
in vec2 vPoint;
in float vLength;
in float vRadius;
in float vEnergy;
in float vVisibility;
uniform vec2 uResolution;
uniform vec3 uBase;
uniform vec3 uActive;
uniform float uGlow;
uniform float uOpacity;
uniform float uFade;
uniform int uShape;
out vec4 outColor;
float smootherstep01(float t) {
  t = clamp(t, 0.0, 1.0);
  return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
}
void main() {
  float d;
  if (uShape == 1) {
    float corner = vRadius * 0.3;
    vec2 q = abs(vLocal) - vec2(vLength + vRadius, vRadius) + corner;
    d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - corner;
  } else {
    d = length(vec2(max(abs(vLocal.x) - vLength, 0.0), vLocal.y)) - vRadius;
  }
  float aa = max(fwidth(d), 0.0001);
  float body = clamp(0.5 - d / aa, 0.0, 1.0);
  float halo = uGlow * vEnergy * 0.5 * exp(-max(d, 0.0) / max(vRadius * 1.3, 0.6));
  float alpha = body + (1.0 - body) * halo;
  vec3 color = mix(uBase, uActive, clamp(vEnergy * 1.2, 0.0, 1.0));
  float fade = 1.0;
  if (uFade > 0.0) {
    vec2 edge = min(vPoint, uResolution - vPoint) / (uFade * 0.4 * min(uResolution.x, uResolution.y));
    fade = smootherstep01(edge.x) * smootherstep01(edge.y);
  }
  alpha *= uOpacity * fade * vVisibility;
  outColor = vec4(color * alpha, alpha);
}`;

  const toRgb = color => {
    const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(color).trim());
    if (!match) return [1, 1, 1];
    const hex = match[1].length === 3 ? match[1].replace(/./g, digit => digit + digit) : match[1];
    return [0, 2, 4].map(index => parseInt(hex.slice(index, index + 2), 16) / 255);
  };
  const smootherstep = t => { const x = Math.min(1, Math.max(0, t)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const backOut = t => { const s = 1.9; const x = t - 1; return 1 + x * x * ((s + 1) * x + s); };
  const compile = (gl, type, source) => { const shader = gl.createShader(type); gl.shaderSource(shader, source); gl.compileShader(shader); return shader; };

  const defaults = {
    dotSize: 5, gap: 18, baseColor: '#3a3446', activeColor: '#ffffff', proximity: 140, strength: 1, bounce: 0.6,
    tension: 0.4, returnDuration: 0.8, shockRadius: 320, shockStrength: 5, swell: 0.8, stretch: 0.5, glow: 0.5,
    shape: 'circle', fade: 0, opacity: 1, intro: true, mouseInteraction: true, clickShock: true, paused: false, dpr: undefined,
    // Site addition: dots right under these elements are not drawn, so text on top stays readable.
    // The field itself keeps moving there, so every dot you can see still reacts to the mouse.
    // quietSoft: of those, the ones that keep a dimmed dot field under the text.
    // quietWhole: of those, the ones that hide dots across their whole box (moving or opaque content).
    quiet: '', quietSoft: '', quietWhole: '', quietPad: 6, quietFeather: 22,
    // Site addition: scroll pins the dots to the page, so they move with it, and a pointer held still
    // while the page scrolls still parts the dots that pass under it.
    // shockIgnore: a press that starts on these elements (buttons, links, the demo screens) makes no ripple.
    scroll: false, shockIgnore: ''
  };

  window.createDotGrid = (canvas, options = {}) => {
    const s = { ...defaults, ...options };
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return null;
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;

    const uniforms = {};
    for (const name of ['uResolution', 'uSize', 'uSwell', 'uStretch', 'uGlow', 'uBase', 'uActive', 'uOpacity', 'uFade', 'uShape']) uniforms[name] = gl.getUniformLocation(program, name);

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const cornerBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, cornerBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const instanceBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 0);
    gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 28, 16);
    gl.vertexAttribDivisor(2, 1);
    gl.bindVertexArray(null);

    const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reduced = reducedQuery.matches;
    const view = { width: 0, height: 0, left: 0, top: 0, ratio: 1 };
    const grid = { count: 0, cols: 1, rows: 1, cell: 1, centerX: 0, centerY: 0, reach: 1, startY: 0, firstRow: 0, scrollY: 0 };
    let rest = new Float32Array(0); let offset = new Float32Array(0); let velocity = new Float32Array(0);
    let force = new Float32Array(0); let next = new Float32Array(0); let wave = new Float32Array(0);
    let energy = new Float32Array(0); let instances = new Float32Array(0); let calm = new Float32Array(0);
    const quietElements = s.quiet ? [...document.querySelectorAll(s.quiet)] : [];
    const lineRange = document.createRange();
    const isSolid = style => style.backgroundImage !== 'none' || !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(style.backgroundColor);
    // Only what is actually drawn: each line of text, each icon, each filled surface. Page coordinates.
    let inkZones = []; let inkDirty = true; let quietKey = '';
    const measureInk = () => {
      inkDirty = false; inkZones = [];
      const sx = window.scrollX; const sy = window.scrollY;
      for (const element of quietElements) {
        const box = element.getBoundingClientRect();
        if (!box.width || !box.height) continue;
        const suppression = s.quietSoft && element.matches(s.quietSoft) ? 0.55 : 1;
        const add = r => {
          const left = Math.max(box.left, r.left); const top = Math.max(box.top, r.top);
          const right = Math.min(box.right, r.right); const bottom = Math.min(box.bottom, r.bottom);
          if (right > left && bottom > top) inkZones.push([left + sx, top + sy, right + sx, bottom + sy, suppression]);
        };
        if ((s.quietWhole && element.matches(s.quietWhole)) || isSolid(getComputedStyle(element))) { add(box); continue; }
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, node => {
          if (node.nodeType === Node.TEXT_NODE) return node.data.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
          if (/^(IMG|SVG|CANVAS|VIDEO|INPUT|svg)$/.test(node.tagName) || isSolid(getComputedStyle(node))) { add(node.getBoundingClientRect()); return NodeFilter.FILTER_REJECT; }
          return NodeFilter.FILTER_SKIP;
        });
        while (walker.nextNode()) { lineRange.selectNodeContents(walker.currentNode); for (const r of lineRange.getClientRects()) add(r); }
      }
    };
    // calm[i] is how visible dot i is: 1 in open space, 0 under a quiet element, feathered in between.
    const measureQuiet = () => {
      if (!quietElements.length) return;
      if (inkDirty) { measureInk(); quietKey = ''; }
      const key = `${window.scrollX},${window.scrollY},${view.left},${view.top},${grid.count}`;
      if (key === quietKey) return;
      quietKey = key;
      const pad = s.quietPad; const feather = Math.max(1, s.quietFeather); const zones = [];
      const ox = window.scrollX + view.left; const oy = window.scrollY + view.top;
      for (const [l, t, r, b, suppression] of inkZones) {
        const left = l - ox - pad; const top = t - oy - pad; const right = r - ox + pad; const bottom = b - oy + pad;
        if (bottom < -feather || top > view.height + feather || right < -feather || left > view.width + feather) continue;
        zones.push([left, top, right, bottom, suppression]);
      }
      for (let i = 0; i < grid.count; i++) {
        const x = rest[i * 2]; const y = rest[i * 2 + 1]; let quiet = 0;
        for (const [left, top, right, bottom, suppression] of zones) {
          const dx = Math.max(left - x, 0, x - right); const dy = Math.max(top - y, 0, y - bottom);
          if (dx > feather || dy > feather) continue;
          const value = suppression * (1 - smootherstep(Math.hypot(dx, dy) / feather));
          if (value > quiet) { quiet = value; if (quiet >= 1) break; }
        }
        calm[i] = 1 - quiet;
      }
    };
    const pointer = { x: 0, y: 0, vx: 0, vy: 0, time: 0, inside: false, presence: 0 };
    // How fast the page is scrolling, in the same units as the pointer's speed. Only used in scroll mode.
    const flow = { y: 0, vy: 0, time: 0 };
    const shocks = [];
    let introStart = s.intro && !reduced ? -1 : null;
    let visible = true; let raf = 0; let last = 0;

    // Buffer row 0 holds page row grid.firstRow. Without scroll mode that is always row 0 and the grid never moves.
    const firstRowAt = y => s.scroll ? Math.floor((y - grid.startY) / grid.cell) - 1 : 0;
    const placeRows = () => {
      const top = grid.startY + grid.firstRow * grid.cell - (s.scroll ? grid.scrollY : 0);
      for (let row = 0; row < grid.rows; row++) for (let col = 0; col < grid.cols; col++) rest[(row * grid.cols + col) * 2 + 1] = top + row * grid.cell;
    };

    const rebuild = () => {
      const size = s.dotSize; const spacing = s.gap;
      const cell = Math.max(2, size + spacing);
      const cols = Math.max(1, Math.floor((view.width + spacing) / cell));
      const fit = Math.max(1, Math.floor((view.height + spacing) / cell));
      // Pinned to the page, the grid keeps a spare row past each edge of the screen, so scrolling never shows a gap.
      const rows = s.scroll ? Math.ceil(view.height / cell) + 3 : fit;
      const startX = (view.width - (cols * cell - spacing)) / 2 + size / 2;
      const startY = (view.height - (fit * cell - spacing)) / 2 + size / 2;
      const count = cols * rows;
      rest = new Float32Array(count * 2); offset = new Float32Array(count * 2); velocity = new Float32Array(count * 2);
      force = new Float32Array(count * 2); next = new Float32Array(count * 2); wave = new Float32Array(count * 4);
      energy = new Float32Array(count); instances = new Float32Array(count * 7); calm = new Float32Array(count).fill(1);
      inkDirty = true; quietKey = '';
      Object.assign(grid, { count, cols, rows, cell, startY, centerX: view.width / 2, centerY: view.height / 2, reach: Math.hypot(view.width, view.height) / 2 });
      grid.scrollY = s.scroll ? window.scrollY : 0; grid.firstRow = firstRowAt(grid.scrollY);
      for (let i = 0; i < count; i++) rest[i * 2] = startX + (i % cols) * cell;
      placeRows();
      gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, instances.byteLength, gl.DYNAMIC_DRAW);
    };

    // Scroll mode: follow the page. Rows that leave one edge come back at the other edge at rest,
    // and every dot still on screen keeps its own motion, so nothing jumps while it settles.
    const followPage = () => {
      if (!s.scroll || window.scrollY === grid.scrollY) return;
      grid.scrollY = window.scrollY;
      const first = firstRowAt(grid.scrollY); const shift = first - grid.firstRow;
      if (shift) {
        const keep = grid.rows - Math.abs(shift);
        for (const [array, stride, blank] of [[offset, 2, 0], [velocity, 2, 0], [energy, 1, 0], [calm, 1, 1]]) {
          const width = grid.cols * stride;
          if (keep <= 0) array.fill(blank);
          else if (shift > 0) { array.copyWithin(0, shift * width); array.fill(blank, keep * width); }
          else { array.copyWithin(-shift * width, 0, keep * width); array.fill(blank, 0, -shift * width); }
        }
        grid.firstRow = first;
      }
      placeRows();
    };

    const step = (dt, now) => {
      measureQuiet();
      if (reduced) {
        shocks.length = 0;
        pointer.vx = 0; pointer.vy = 0; flow.vy = 0;
        const presenceTarget = s.mouseInteraction && pointer.inside ? 1 : 0;
        pointer.presence += (presenceTarget - pointer.presence) * (1 - Math.exp(-dt / 0.2));
        return;
      }
      const zeta = 1 - 0.85 * Math.min(1, Math.max(0, s.bounce));
      const omega = 4 / (zeta * Math.max(0.2, s.returnDuration));
      const stiffness = omega * omega; const damping = 2 * zeta * omega;
      const radius = Math.max(1, s.proximity);
      // While the page scrolls, pinned dots slide under the pointer, so it moves through them even when held still.
      const moveX = pointer.vx; const moveY = pointer.vy + flow.vy;
      const speed = Math.hypot(moveX, moveY);
      const drive = s.mouseInteraction && pointer.inside ? 6500 * Math.tanh(speed / 900) * s.strength : 0;
      const dirX = speed > 0.001 ? moveX / speed : 0; const dirY = speed > 0.001 ? moveY / speed : 0;
      const width = grid.cell * 1.4; const travel = 650;
      // In scroll mode a ripple is kept in page coordinates, so it travels with the page too.
      const lift = s.scroll ? grid.scrollY : 0;
      const active = shocks.map(shock => {
        const front = ((now - shock.start) / 1000) * travel;
        const power = smootherstep(1 - front / Math.max(1, s.shockRadius));
        return { ...shock, y: shock.y - lift, front, amplitude: power * s.shockStrength * grid.cell * 0.24 };
      });
      const coupling = (Math.max(0, s.tension) * 900) ** 2 / (grid.cell * grid.cell);
      const viscosity = Math.sqrt(coupling) * 0.06;
      const limit = Math.sqrt(stiffness + 8 * coupling) + damping + 8 * viscosity;
      const steps = Math.min(24, Math.max(1, Math.ceil(dt / Math.min(1 / 120, 1.2 / limit))));
      const h = dt / steps;
      for (let i = 0; i < grid.count; i++) {
        const index = i * 2; const rx = rest[index]; const ry = rest[index + 1];
        let ax = 0; let ay = 0;
        if (drive > 0) {
          const ex = rx + offset[index] - pointer.x; const ey = ry + offset[index + 1] - pointer.y;
          const distance = Math.hypot(ex, ey);
          if (distance < radius) {
            const weight = smootherstep(1 - distance / radius) * drive;
            const nx = distance > 0.001 ? ex / distance : 0; const ny = distance > 0.001 ? ey / distance : 0;
            ax += weight * (dirX + nx * 0.6); ay += weight * (dirY + ny * 0.6);
          }
        }
        let wx = 0; let wy = 0; let wvx = 0; let wvy = 0;
        for (const shock of active) {
          if (shock.amplitude <= 0) continue;
          const ex = rx - shock.x; const ey = ry - shock.y; const distance = Math.hypot(ex, ey);
          const u = (distance - shock.front) / width;
          if (Math.abs(u) < 3 && distance > 0.001) {
            const nx = ex / distance; const ny = ey / distance;
            const profile = Math.exp(-u * u); const push = shock.amplitude * profile;
            const rate = ((shock.amplitude * 2 * u * profile) / width) * travel;
            wx += nx * push; wy += ny * push; wvx += nx * rate; wvy += ny * rate;
            ax += nx * push * stiffness * 0.35; ay += ny * push * stiffness * 0.35;
          }
        }
        force[index] = ax; force[index + 1] = ay;
        const target = i * 4; wave[target] = wx; wave[target + 1] = wy; wave[target + 2] = wvx; wave[target + 3] = wvy;
      }
      const { cols, rows } = grid; const stride = cols * 2;
      for (let n = 0; n < steps; n++) {
        for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
          const index = (row * cols + col) * 2;
          let ax = force[index] - stiffness * offset[index] - damping * velocity[index];
          let ay = force[index + 1] - stiffness * offset[index + 1] - damping * velocity[index + 1];
          if (coupling > 0) {
            let lx = -4 * offset[index]; let ly = -4 * offset[index + 1];
            let mx = -4 * velocity[index]; let my = -4 * velocity[index + 1];
            if (col > 0) { lx += offset[index - 2]; ly += offset[index - 1]; mx += velocity[index - 2]; my += velocity[index - 1]; }
            if (col < cols - 1) { lx += offset[index + 2]; ly += offset[index + 3]; mx += velocity[index + 2]; my += velocity[index + 3]; }
            if (row > 0) { lx += offset[index - stride]; ly += offset[index - stride + 1]; mx += velocity[index - stride]; my += velocity[index - stride + 1]; }
            if (row < rows - 1) { lx += offset[index + stride]; ly += offset[index + stride + 1]; mx += velocity[index + stride]; my += velocity[index + stride + 1]; }
            ax += coupling * lx + viscosity * mx; ay += coupling * ly + viscosity * my;
          }
          next[index] = velocity[index] + ax * h; next[index + 1] = velocity[index + 1] + ay * h;
        }
        for (let i = 0; i < offset.length; i++) { velocity[i] = next[i]; offset[i] += velocity[i] * h; }
      }
      for (let i = 0; i < grid.count; i++) {
        const index = i * 2; const target = i * 4;
        energy[i] = Math.min(1,
          (Math.hypot(velocity[index] + wave[target + 2], velocity[index + 1] + wave[target + 3]) / 380) * 0.85 +
          (Math.hypot(offset[index] + wave[target], offset[index + 1] + wave[target + 1]) / (grid.cell * 2.2)) * 0.35);
      }
      for (let i = shocks.length - 1; i >= 0; i--) if (active[i].front > s.shockRadius + width * 3) shocks.splice(i, 1);
      const decay = 1 - Math.exp(-dt / 0.08);
      pointer.vx -= pointer.vx * decay; pointer.vy -= pointer.vy * decay; flow.vy -= flow.vy * decay;
      const presenceTarget = s.mouseInteraction && pointer.inside ? 1 : 0;
      pointer.presence += (presenceTarget - pointer.presence) * (1 - Math.exp(-dt / 0.2));
    };

    const render = now => {
      const radius = Math.max(1, s.proximity);
      const introAge = introStart === null ? Infinity : introStart < 0 ? 0 : (now - introStart) / 1000;
      const introFront = introAge * grid.reach * 1.25; const introBand = grid.cell * 4;
      for (let i = 0; i < grid.count; i++) {
        const index = i * 2; const source = i * 4; const shown = calm[i];
        const x = rest[index] + offset[index] + wave[source];
        const y = rest[index + 1] + offset[index + 1] + wave[source + 1];
        let glowing = energy[i];
        if (pointer.presence > 0.001) {
          const distance = Math.hypot(x - pointer.x, y - pointer.y);
          if (distance < radius) glowing = Math.max(glowing, smootherstep(1 - distance / radius) * 0.4 * pointer.presence);
        }
        let scale = 1;
        if (introStart !== null) {
          const distance = Math.hypot(rest[index] - grid.centerX, rest[index + 1] - grid.centerY);
          const appear = Math.min(1, Math.max(0, (introFront - distance) / introBand));
          scale = appear >= 1 ? 1 : Math.max(0, backOut(appear));
          glowing = Math.max(glowing, Math.sin(appear * Math.PI) * 0.6);
        }
        const target = i * 7;
        instances[target] = x; instances[target + 1] = y;
        instances[target + 2] = velocity[index] + wave[source + 2]; instances[target + 3] = velocity[index + 1] + wave[source + 3];
        instances[target + 4] = glowing; instances[target + 5] = scale; instances[target + 6] = shown;
      }
      const base = toRgb(s.baseColor); const accent = toRgb(s.activeColor);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(program);
      gl.uniform2f(uniforms.uResolution, view.width, view.height);
      gl.uniform1f(uniforms.uSize, Math.max(0.5, s.dotSize));
      gl.uniform1f(uniforms.uSwell, reduced ? 0 : Math.max(0, s.swell));
      gl.uniform1f(uniforms.uStretch, reduced ? 0 : Math.max(0, s.stretch));
      gl.uniform1f(uniforms.uGlow, Math.max(0, s.glow));
      gl.uniform3f(uniforms.uBase, base[0], base[1], base[2]);
      gl.uniform3f(uniforms.uActive, accent[0], accent[1], accent[2]);
      gl.uniform1f(uniforms.uOpacity, Math.min(1, Math.max(0, s.opacity)));
      gl.uniform1f(uniforms.uFade, Math.min(1, Math.max(0, s.fade)));
      gl.uniform1i(uniforms.uShape, s.shape === 'square' ? 1 : 0);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, instances);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, grid.count);
      gl.bindVertexArray(null);
    };

    const settled = now => {
      if (shocks.length) return false;
      if (introStart !== null) { if (introStart < 0 || (now - introStart) / 1000 < 1.6) return false; introStart = null; }
      if (Math.abs(pointer.vx) + Math.abs(pointer.vy) + Math.abs(flow.vy) > 1) return false;
      const presenceTarget = s.mouseInteraction && pointer.inside ? 1 : 0;
      if (Math.abs(presenceTarget - pointer.presence) > 0.002) return false;
      for (let i = 0; i < offset.length; i++) if (Math.abs(offset[i]) > 0.02 || Math.abs(velocity[i]) > 0.5) return false;
      return true;
    };

    const frame = now => {
      raf = 0;
      if (s.paused || !visible || document.hidden) return;
      if (introStart !== null && introStart < 0) introStart = now;
      const dt = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      followPage(); step(dt, now); render(now);
      if (!settled(now)) raf = requestAnimationFrame(frame);
    };
    const wake = () => { if (raf || s.paused || !visible || document.hidden) return; last = performance.now(); raf = requestAnimationFrame(frame); };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const ratio = Math.min(s.dpr ?? window.devicePixelRatio ?? 1, 2);
      const width = Math.max(1, Math.round(rect.width)); const height = Math.max(1, Math.round(rect.height));
      Object.assign(view, { width, height, left: rect.left, top: rect.top, ratio });
      canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
      rebuild(); measureQuiet(); render(performance.now());
    };
    const locate = event => { const rect = canvas.getBoundingClientRect(); view.left = rect.left; view.top = rect.top; return [event.clientX - rect.left, event.clientY - rect.top]; };

    const onMove = event => {
      if (!s.mouseInteraction) return;
      const [x, y] = locate(event);
      const inside = x >= 0 && y >= 0 && x <= view.width && y <= view.height;
      const time = event.timeStamp || performance.now();
      if (inside && pointer.inside && pointer.time) {
        const elapsed = Math.max(4, time - pointer.time) / 1000;
        pointer.vx += ((x - pointer.x) / elapsed - pointer.vx) * 0.6;
        pointer.vy += ((y - pointer.y) / elapsed - pointer.vy) * 0.6;
      } else { pointer.vx = 0; pointer.vy = 0; }
      pointer.x = x; pointer.y = y; pointer.time = time;
      if (inside !== pointer.inside || inside) { pointer.inside = inside; wake(); }
    };
    const onLeave = () => { pointer.inside = false; pointer.time = 0; wake(); };
    const onOut = event => { if (!event.relatedTarget) onLeave(); };
    const onDown = event => {
      if (!s.clickShock || reduced) return;
      if (s.shockIgnore && event.target instanceof Element && event.target.closest(s.shockIgnore)) return;
      const [x, y] = locate(event);
      if (x < 0 || y < 0 || x > view.width || y > view.height) return;
      shocks.push({ x, y: y + (s.scroll ? window.scrollY : 0), start: performance.now() });
      if (shocks.length > 6) shocks.shift();
      wake();
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerout', onOut);
    window.addEventListener('blur', onLeave);
    new ResizeObserver(() => { resize(); wake(); }).observe(canvas);
    // Scrolling redraws the dots: pinned dots move with the page, and the gaps under text follow it.
    const onScroll = event => {
      const time = event.timeStamp || performance.now();
      const elapsed = (time - flow.time) / 1000;
      // Within one gesture the speed follows the page the way a pointer's does; a new gesture starts from rest.
      if (s.scroll && flow.time && elapsed < 0.1) flow.vy += ((window.scrollY - flow.y) / Math.max(0.004, elapsed) - flow.vy) * 0.6;
      flow.y = window.scrollY; flow.time = time;
      wake();
    };
    if (s.scroll || quietElements.length) window.addEventListener('scroll', onScroll, { passive: true });
    // Text changes between chapters; redraw so the gaps under it follow.
    // Elements matching quietWhole only track their outer bounding box via ResizeObserver.
    if (quietElements.length) {
      const isWhole = element => Boolean(s.quietWhole && element.matches(s.quietWhole));
      const dynamicQuietElements = quietElements.filter(element => !isWhole(element));
      const remeasure = () => { inkDirty = true; wake(); };
      const follow = new ResizeObserver(remeasure);
      const changed = dynamicQuietElements.length ? new MutationObserver(remeasure) : null;
      follow.observe(document.body);
      for (const element of quietElements) {
        follow.observe(element);
        if (changed && !isWhole(element)) {
          changed.observe(element, { childList: true, characterData: true, subtree: true });
        }
      }
      if (dynamicQuietElements.length) {
        const settledIn = event => {
          const target = event.target;
          if (!(target instanceof Node)) return;
          if (dynamicQuietElements.some(element => element.contains(target))) remeasure();
        };
        document.addEventListener('animationend', settledIn);
        document.addEventListener('transitionend', settledIn);
      }
      document.fonts?.ready.then(remeasure);
    }
    reducedQuery.addEventListener('change', event => {
      reduced = event.matches;
      if (reduced) {
        introStart = null;
        shocks.length = 0;
        offset.fill(0); velocity.fill(0); wave.fill(0); energy.fill(0);
      }
      if (!document.hidden && visible) render(performance.now());
      wake();
    });
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) wake(); }).observe(canvas);
    document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else wake(); });
    resize(); wake();
    return { settings: s, refresh: () => { render(performance.now()); wake(); } };
  };
})();
