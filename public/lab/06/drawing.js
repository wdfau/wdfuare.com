// Orthographic drawing of a forged anvil. All dimensions are in millimetres.
class AnvilDrawing {
  constructor(canvas, proof = false) {
    this.canvas = canvas;
    this.proof = proof;
    this.spread = 0;
    this.animation = 0;
    this.context = canvas.getContext("2d");
    if (!this.context) return;
    this.observer = new ResizeObserver(() => this.draw());
    this.observer.observe(canvas);
  }

  setExploded(exploded) {
    cancelAnimationFrame(this.animation);
    const target = exploded ? 1 : 0;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || (typeof this.canvas.checkVisibility === "function" && !this.canvas.checkVisibility())) {
      this.spread = target;
      this.draw();
      return;
    }
    const initial = this.spread;
    const started = performance.now();
    const paint = (time) => {
      const t = Math.min(1, (time - started) / 520);
      this.spread = initial + (target - initial) * (1 - (1 - t) ** 3);
      this.draw();
      if (t < 1) this.animation = requestAnimationFrame(paint);
    };
    this.animation = requestAnimationFrame(paint);
  }

  draw() {
    const { canvas, context: ctx, spread, proof } = this;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!ctx || w < 2 || h < 2) return;
    const dpr = Math.min(devicePixelRatio || 1, 3);
    const pw = Math.round(w * dpr);
    const ph = Math.round(h * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const scale = Math.min(w / 310, h / (proof ? 183 : 200 + spread * 74));
    const ox = w / 2 + 6 * scale;
    const oy = h / 2 + (40 + spread * 38) * scale;
    const project = ([x, y, z]) => [ox + (.891 * x + .454 * y) * scale, oy + (.227 * x - .446 * y - .866 * z) * scale];
    const depth = ([x, y, z]) => .393 * x - .772 * y + .5 * z;
    const edge = proof ? "rgba(89,74,59,.7)" : "#534d43";
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    function path(points, close = true) {
      ctx.beginPath();
      points.forEach((p, i) => {
        const [x, y] = project(p);
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      });
      if (close) ctx.closePath();
    }
    function line(points, color, width = .8, dash = []) {
      ctx.setLineDash(dash);
      path(points, false);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    function ring(cx, a, b, bevel, z) {
      return [[-a + bevel, -b], [a - bevel, -b], [a, -b + bevel], [a, b - bevel],
        [a - bevel, b], [-a + bevel, b], [-a, b - bevel], [-a, -b + bevel]].map(([x, y]) => [cx + x, y, z]);
    }
    function disc(x, y, z, radius, sides = 18) {
      return Array.from({ length: sides }, (_, i) => {
        const a = i * Math.PI * 2 / sides;
        return [x + Math.cos(a) * radius, y + Math.sin(a) * radius, z];
      });
    }
    function mark(points, color) {
      path(points);
      ctx.fillStyle = color;
      ctx.fill();
    }
    function dimension(from, to, label) {
      const [a, b] = [project(from), project(to)];
      const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
      ctx.save();
      ctx.translate(a[0], a[1]);
      ctx.rotate(angle);
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      ctx.strokeStyle = "#827461";
      ctx.lineWidth = .7;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(length, 0);
      for (const end of [0, length]) {
        ctx.moveTo(end - 3, 3); ctx.lineTo(end + 3, -3);
      }
      ctx.stroke();
      ctx.fillStyle = "#665b4c";
      ctx.font = '11px "Courier New", monospace';
      ctx.textAlign = "center";
      ctx.fillText(label, length / 2, -4);
      ctx.restore();
    }

    if (!proof) {
      for (let x = -85; x <= 88; x += 11) {
        line([[x, -46, -3], [x + 29, 48, -3]], "rgba(110,96,75,.20)", .65);
      }
      if (w > 265 && h > 175) {
        line([[-153, -2, 0], [-153, -65, 0]], "#90826e", .65, [3, 4]);
        line([[108, -5, 0], [108, -65, 0]], "#90826e", .65, [3, 4]);
        dimension([-153, -60, 0], [108, -60, 0], "261 mm");
      }
    }
    if (spread > .03) {
      for (const [x, y] of [[-37, -16], [56, 15]]) {
        line([[x, y, 11], [x, y, 102 + spread * 89]], "rgba(176,64,18,.68)", .8, [3, 4]);
      }
    }

    const faces = [];
    function face(points, material, width = .75, detail = null) {
      const [p, q, r] = points;
      const a = q.map((n, i) => n - p[i]);
      const b = r.map((n, i) => n - p[i]);
      const normal = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      if (depth(normal) <= 0) return;
      const magnitude = Math.hypot(...normal);
      const light = (-.42 * normal[0] - .48 * normal[1] + .76 * normal[2]) / magnitude;
      const level = .84 + light * .19;
      const rgb = material.map(n => Math.max(0, Math.min(255, Math.round(n * level))));
      const fill = proof ? (material === hot ? "#e5af92" : "#e3dbcc") : "rgb(" + rgb.join(",") + ")";
      const z = points.reduce((total, point) => total + depth(point), 0) / points.length;
      faces.push({ points, fill, z, width, detail });
    }
    function joinRings(lower, upper, material, width) {
      for (let i = 0; i < lower.length; i++) {
        const n = (i + 1) % lower.length;
        face([lower[i], lower[n], upper[n], upper[i]], material, width);
      }
    }
    function solid(levels, material, cap = material, detail = null) {
      for (let i = 1; i < levels.length; i++) joinRings(levels[i - 1], levels[i], material);
      face(levels[levels.length - 1], cap, 1, detail);
    }
    function paintFaces() {
      faces.sort((a, b) => a.z - b.z);
      for (const f of faces) {
        path(f.points);
        ctx.fillStyle = f.fill;
        ctx.fill();
        ctx.strokeStyle = edge;
        ctx.lineWidth = f.width;
        ctx.stroke();
        if (f.detail) f.detail();
      }
      faces.length = 0;
    }

    const iron = [172, 166, 151];
    const steel = [209, 204, 190];
    const dark = [133, 128, 115];
    const hot = [255, 88, 25];
    solid([ring(8, 69, 44, 8, 0), ring(8, 69, 44, 8, 5), ring(8, 65, 41, 7, 9)], dark, steel, () => {
      for (const x of [-45, 60]) for (const y of [-32, 32]) {
        mark(disc(x, y, 9.2, 4.1, 6), "#554d41");
        line([[x - 2, y - .8, 9.3], [x + 2, y + .8, 9.3]], "#c4bca9", .8);
      }
    });
    paintFaces();

    const separation = spread * 34;
    const profile = [
      [53, 31, 10, 9], [57, 32, 11, 15], [50, 28, 10, 23], [34, 20, 8, 38],
      [29, 18, 7, 48], [31, 19, 7, 58], [40, 22, 8, 68], [59, 27, 10, 82], [73, 29, 8, 89]
    ];
    solid(profile.map(([a, b, cut, z]) => ring(12, a, b, cut, z + separation)), iron, steel);
    paintFaces();

    const headLift = spread * 90;
    const horn = [[-153, .55, .6, 101], [-143, 3, 2.4, 100], [-121, 9, 5.8, 98],
      [-100, 16, 9.5, 96], [-78, 22, 13, 94], [-59, 26, 16, 93]];
    let previous = null;
    for (const [x, ry, rz, z] of horn) {
      const section = Array.from({ length: 16 }, (_, i) => {
        const a = i * Math.PI / 8;
        return [x, Math.cos(a) * ry, z + Math.sin(a) * rz + headLift];
      });
      if (previous) joinRings(previous, section, steel, .45);
      previous = section;
    }
    solid([ring(23, 84, 30, 4, 88 + headLift), ring(23, 85, 31, 4, 96 + headLift)], dark);
    solid([ring(23, 85, 31, 4, 96 + headLift), ring(23, 85, 31, 4, 105 + headLift),
      ring(23, 83, 29, 3, 108 + headLift)], hot, hot, () => {
      const z = 108.15 + headLift;
      mark([[62, -6, z], [75, -6, z], [75, 7, z], [62, 7, z]], "#5f3828");
      line([[62, -6, z], [62, 7, z], [75, 7, z]], "#b6562b", .8);
      mark(disc(89, 0, z, 3.9), "#653b28");
      for (let i = 0; i < 4; i++) line([[-52 + i * 4, -23, z], [-42 + i * 4, -23, z]], "#b54a24", .55);
    });
    paintFaces();
  }
}
