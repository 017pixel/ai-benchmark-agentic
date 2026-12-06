// Kleine Render-Engine für Pixelporträts.
// Alles rechnet in einem 256 × 256-Raster; jeder Bildpunkt ist ein Pixel.

export const W = 256;
export const H = 256;

export const clamp = (v, min = 0, max = 1) => (v < min ? min : v > max ? max : v);
export const mix = (a, b, t) => a + (b - a) * t;
export const smoothstep = (edge0, edge1, x) => {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = clamp((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};
export const norm3 = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
export const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// Deterministisches Rauschen – gleiche Eingabe, gleiches Bild.
export function hash2(x, y, seed = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1013904223);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

export function noise(x, y, seed = 0) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  return mix(mix(a, b, u), mix(c, d, u), v);
}

export function fbm(x, y, octaves = 3, seed = 0) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise(x * freq, y * freq, seed + i * 37);
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum / norm;
}

// Weiche Flächen. Rückgabe 0..1 als Pixel-Deckung.
export function ellipse(x, y, cx, cy, rx, ry, soft = 0.7) {
  const dx = (x + 0.5 - cx) / rx;
  const dy = (y + 0.5 - cy) / ry;
  const d = Math.sqrt(dx * dx + dy * dy);
  return smoothstep(-soft / Math.min(rx, ry), soft / Math.min(rx, ry), 1 - d);
}

export function capsule(x, y, ax, ay, bx, by, r, soft = 0.8) {
  const px = x + 0.5;
  const py = y + 0.5;
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const t = clamp((wx * vx + wy * vy) / (vx * vx + vy * vy || 1));
  const dx = px - (ax + vx * t);
  const dy = py - (ay + vy * t);
  return smoothstep(r + soft, r - soft, Math.hypot(dx, dy));
}

// Höhe als Glocke – für Nase, Brauen, Wangen.
export function bell(x, y, cx, cy, sx, sy) {
  const dx = (x + 0.5 - cx) / sx;
  const dy = (y + 0.5 - cy) / sy;
  return Math.exp(-0.5 * (dx * dx + dy * dy));
}

export function profileAt(stops, t) {
  if (t <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    if (t <= stops[i][0]) {
      const [t0, v0] = stops[i - 1];
      const [t1, v1] = stops[i];
      const k = smoothstep(0, 1, (t - t0) / (t1 - t0));
      return mix(v0, v1, k);
    }
  }
  return stops[stops.length - 1][1];
}

// Farb-Puffer: Albedo, Höhe, Glanz.
export function createBuffer() {
  return {
    r: new Float32Array(W * H),
    g: new Float32Array(W * H),
    b: new Float32Array(W * H),
    h: new Float32Array(W * H),
    spec: new Float32Array(W * H),
    gloss: new Float32Array(W * H),
    a: new Float32Array(W * H),
  };
}

export function put(buf, x, y, color, { height = null, spec = null, gloss = null, alpha = 1 } = {}) {
  if (x < 0 || y < 0 || x >= W || y >= H || alpha <= 0) return;
  const i = y * W + x;
  const a = clamp(alpha);
  buf.r[i] = mix(buf.r[i], color[0], a);
  buf.g[i] = mix(buf.g[i], color[1], a);
  buf.b[i] = mix(buf.b[i], color[2], a);
  if (height !== null) buf.h[i] = mix(buf.h[i], height, a);
  if (spec !== null) buf.spec[i] = mix(buf.spec[i], spec, a);
  if (gloss !== null) buf.gloss[i] = mix(buf.gloss[i], gloss, a);
  buf.a[i] = Math.max(buf.a[i], a);
}

export function addHeight(buf, x, y, amount, alpha = 1) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  buf.h[y * W + x] += amount * alpha;
}

export function multiply(buf, x, y, factor, alpha = 1) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = y * W + x;
  const a = clamp(alpha);
  buf.r[i] = mix(buf.r[i], buf.r[i] * factor[0], a);
  buf.g[i] = mix(buf.g[i], buf.g[i] * factor[1], a);
  buf.b[i] = mix(buf.b[i], buf.b[i] * factor[2], a);
}

const BAYER = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
].map((v) => v / 16 - 0.5);

// Beleuchtung + Quantisierung. Ergebnis ist RGBA für ein Canvas.
export function shade(buf, options = {}) {
  const light = norm3(options.light ?? [-0.55, -0.5, 0.5]);
  const levels = options.levels ?? 16;
  const out = new Uint8ClampedArray(W * H * 4);
  const half = norm3([light[0], light[1], light[2] + 1]);
  const rimDir = norm3(options.rim ?? [0.65, -0.15, 0.25]);
  const step = 1 / Math.max(1, levels - 1);

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const hC = buf.h[i];
      const hL = x > 0 && buf.a[i - 1] > 0 ? buf.h[i - 1] : hC;
      const hR = x < W - 1 && buf.a[i + 1] > 0 ? buf.h[i + 1] : hC;
      const hU = y > 0 && buf.a[i - W] > 0 ? buf.h[i - W] : hC;
      const hD = y < H - 1 && buf.a[i + W] > 0 ? buf.h[i + W] : hC;

      let nx = -(hR - hL) * 0.5;
      let ny = -(hD - hU) * 0.5;
      let nz = 1;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl;
      ny /= nl;
      nz /= nl;

      const ndl = nx * light[0] + ny * light[1] + nz * light[2];
      // weiches Licht mit leichter Streuung, wie Haut sie macht
      const diff = Math.pow(clamp((ndl + 0.08) / 1.08), 1.15);

      // Einfache Höhlen-Verdunkelung: liegt ein Pixel tiefer als seine Umgebung?
      const around = (hL + hR + hU + hD) * 0.25;
      const cavity = clamp((around - hC) / 14, 0, 1);
      const ao = 1 - cavity * 0.42;

      const amb = (0.32 + 0.1 * (ny * 0.5 + 0.5)) * ao;
      const warmDiff = diff * 0.95 * ao;

      const spec = buf.spec[i] * Math.pow(Math.max(0, nx * half[0] + ny * half[1] + nz * half[2]), Math.max(1, buf.gloss[i]));
      const rim = Math.pow(1 - nz, 2.4) * Math.max(0, nx * rimDir[0] + ny * rimDir[1] + nz * rimDir[2]);

      // Kühles Umgebungslicht, warmes Hauptlicht, kühle Kante.
      const lr = amb * 0.58 + warmDiff * 1.02 + rim * 0.14;
      const lg = amb * 0.67 + warmDiff * 0.94 + rim * 0.17;
      const lb = amb * 0.84 + warmDiff * 0.8 + rim * 0.22;

      let r = buf.r[i] * lr + spec * 0.9;
      let g = buf.g[i] * lg + spec * 0.9;
      let b = buf.b[i] * lb + spec * 0.95;

      // Sanfte Lichter: Weiß nicht hart abschneiden.
      r = r / (1 + r * 0.12);
      g = g / (1 + g * 0.12);
      b = b / (1 + b * 0.12);

      const d = BAYER[(y & 3) * 4 + (x & 3)] * step * 0.55;
      const o = i * 4;
      out[o] = clamp(Math.round((r + d) / step) * step) * 255;
      out[o + 1] = clamp(Math.round((g + d) / step) * step) * 255;
      out[o + 2] = clamp(Math.round((b + d) / step) * step) * 255;
      out[o + 3] = 255;
    }
  }
  return out;
}
