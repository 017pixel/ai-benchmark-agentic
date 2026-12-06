// Gemeinsame Bausteine für die Porträts.
import {
  W, H, clamp, mix, smoothstep, ellipse, bell, profileAt, put, addHeight, multiply, fbm, hash2,
} from './engine.js';

export const v3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const scale3 = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
export const tint = (c, toward, t) => v3(c, toward, t);

// Dunkler Hintergrund mit weichem Lichtkegel und feinem Korn.
export function paintBackground(buf, {
  center = [0.085, 0.095, 0.105],
  edge = [0.035, 0.04, 0.047],
  halo = [0.03, 0.028, 0.024],
  seed = 1,
} = {}) {
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dx = (x + 0.5 - W * 0.48) / (W * 0.6);
      const dy = (y + 0.5 - H * 0.4) / (H * 0.7);
      const d = Math.hypot(dx, dy);
      const t = smoothstep(0.1, 1.05, d);
      let c = v3(center, edge, t);
      const glow = Math.exp(-((x - 128) ** 2 + (y - 108) ** 2) / (2 * 95 * 95));
      c = [c[0] + halo[0] * glow, c[1] + halo[1] * glow, c[2] + halo[2] * glow];
      const grain = (hash2(x, y, seed) - 0.5) * 0.012;
      put(buf, x, y, [c[0] + grain, c[1] + grain, c[2] + grain]);
    }
  }
  // Der Hintergrund zählt nicht als Körperfläche für die Normalen.
  buf.a.fill(0);
}

export function paintShoulders(buf, {
  y0 = 204,
  topHalf = 52,
  bottomHalf = 122,
  color = [0.17, 0.18, 0.19],
  seed = 5,
  foldScale = 1,
  collar = null,
} = {}) {
  for (let y = Math.floor(y0) - 2; y < H; y++) {
    const t = (y - y0) / (H - y0);
    const halfW = mix(topHalf, bottomHalf, smoothstep(0, 1, clamp(t)));
    for (let x = 0; x < W; x++) {
      const dx = Math.abs(x + 0.5 - 128);
      let cov = smoothstep(halfW + 0.8, halfW - 0.8, dx) * smoothstep(y0 - 1.2, y0 + 1.2, y + 0.5);
      if (cov <= 0) continue;
      const fold = fbm(x * 0.035, y * 0.05, 3, seed);
      const fold2 = fbm(x * 0.012 + 40, y * 0.018, 2, seed + 9);
      const light = 0.7 + fold * 0.45 * foldScale + (fold2 - 0.5) * 0.3;
      const c = scale3(color, light);
      put(buf, x, y, c, {
        height: 5 + t * 9 + fold * 2.2 * foldScale,
        spec: 0.015,
        gloss: 5,
        alpha: cov,
      });
      if (collar) {
        const ring = Math.abs(Math.hypot((x + 0.5 - 128) / 34, (y + 0.5 - y0 - 2) / 20) - 1);
        if (ring < 0.16) {
          put(buf, x, y, scale3(collar, 0.85 + fold * 0.3), { height: 8 + t * 8, alpha: cov * (1 - ring / 0.16) });
        }
      }
    }
  }
}

export function paintNeck(buf, {
  top = 156,
  bottom = 216,
  topHalf = 22,
  bottomHalf = 30,
  skin = [0.8, 0.6, 0.49],
  shadow = 0.62,
  seed = 3,
} = {}) {
  for (let y = Math.floor(top); y <= bottom; y++) {
    const t = clamp((y - top) / (bottom - top));
    const halfW = mix(topHalf, bottomHalf, smoothstep(0, 1, t));
    for (let x = 0; x < W; x++) {
      const dx = Math.abs(x + 0.5 - 128 - 2);
      const cov = smoothstep(halfW + 0.8, halfW - 0.8, dx);
      if (cov <= 0) continue;
      const n = fbm(x * 0.08, y * 0.08, 2, seed);
      const up = smoothstep(0, 0.55, t);
      const col = scale3(skin, shadow + 0.24 * up + n * 0.05);
      // Schatten des Kiefers auf dem Hals
      const chinShade = 1 - 0.3 * smoothstep(0.35, 0, t) * smoothstep(halfW, halfW * 0.4, dx);
      put(buf, x, y, scale3(col, chinShade), {
        height: 6 + 8 * t + n * 1.2,
        spec: 0.02,
        gloss: 8,
        alpha: cov,
      });
    }
  }
}

// Gesichts-Silhouette: Halbbreite pro Höhe, leichte Drehung.
export function faceField(x, y, f) {
  const px = x + 0.5;
  const py = y + 0.5;
  const top = f.cy - f.ry;
  const bottom = f.cy + f.ry;
  const v = (py - top) / (bottom - top);
  if (v < 0 || v > 1) return null;
  const halfW = f.rx * profileAt(f.profile, v);
  const center = f.cx + f.turn * (0.22 - v * 0.3);
  const dx = px - center;
  const edge = halfW - Math.abs(dx);
  if (edge <= 0) return null;
  const cov = smoothstep(0, 1.1, edge);
  return { px, py, v, halfW, center, dx, edge, cov };
}

export function skullDome(f, px, py) {
  const dx = (px - (f.cx + f.turn * 0.15)) / (f.rx * 1.04);
  const dy = (py - (f.cy - f.ry * 0.08)) / (f.ry * 1.03);
  return f.depth * Math.sqrt(clamp(1 - dx * dx - dy * dy, 0, 1));
}

export function paintFaceBase(buf, f, {
  skin = [0.82, 0.63, 0.51],
  spec = 0.05,
  gloss = 16,
  seed = 11,
} = {}) {
  const top = f.cy - f.ry;
  const bottom = f.cy + f.ry;
  for (let y = Math.floor(top) - 1; y <= bottom + 1; y++) {
    for (let x = Math.floor(f.cx - f.rx - 12); x <= f.cx + f.rx + 12; x++) {
      const ff = faceField(x, y, f);
      if (!ff) continue;
      const dome = skullDome(f, ff.px, ff.py);
      const edgeSoft = smoothstep(0, 4.5, ff.edge);
      let h = dome * edgeSoft;
      const mott = fbm(x * 0.045, y * 0.045, 2, seed) - 0.5;
      const warm = fbm(x * 0.02 + 9, y * 0.02, 2, seed + 4) - 0.5;
      const col = [
        skin[0] * (1 + mott * 0.05 + warm * 0.05),
        skin[1] * (1 + mott * 0.04 + warm * 0.02),
        skin[2] * (1 + mott * 0.04 - warm * 0.03),
      ];
      put(buf, x, y, col, { height: h, spec, gloss, alpha: ff.cov });
    }
  }
}

// Zusätzliche Höhen (Nase, Brauen, Wangen, Lippen, Kinn …).
export function addFaceHeight(buf, f, fn) {
  const top = f.cy - f.ry;
  const bottom = f.cy + f.ry;
  for (let y = Math.floor(top); y <= bottom; y++) {
    for (let x = Math.floor(f.cx - f.rx - 4); x <= f.cx + f.rx + 4; x++) {
      const ff = faceField(x, y, f);
      if (!ff) continue;
      const dh = fn(ff, x, y);
      if (dh) addHeight(buf, x, y, dh * ff.cov);
    }
  }
}

export function paintEar(buf, {
  cx, cy, rx = 8, ry = 15, skin = [0.8, 0.61, 0.5], side = 1,
} = {}) {
  for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++) {
    for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
      const cov = ellipse(x, y, cx, cy, rx, ry, 1.2);
      if (cov <= 0) continue;
      const ex = (x + 0.5 - cx) / rx;
      const ey = (y + 0.5 - cy) / ry;
      const inner = clamp(1 - Math.hypot(ex * 0.75, ey * 0.85), 0, 1);
      const col = scale3(skin, 0.88 + inner * 0.1 - (ex * side > 0.2 ? 0.08 : 0));
      put(buf, x, y, col, {
        height: 10 + 8 * inner,
        spec: 0.04,
        gloss: 12,
        alpha: cov,
      });
      if (inner > 0.45 && Math.hypot(ex * 0.6, (ey + 0.1) * 0.9) < 0.55) {
        multiply(buf, x, y, [0.82, 0.72, 0.7], cov * 0.6);
      }
    }
  }
}

// Ein Auge mit Lid, Iris, Pupille und Lichtpunkt.
export function paintEye(buf, {
  cx, cy, rx = 15, ry = 7.5,
  iris = [0.36, 0.24, 0.16],
  look = [0, 0.6],
  side = 1,
  lid = [0.22, 0.14, 0.11],
  sclera = [0.88, 0.86, 0.82],
  lashes = 1,
  crease = true,
  tilt = 0.14,
} = {}) {
  const irisR = Math.min(rx * 0.52, ry * 1.04);
  const pupilR = irisR * 0.4;
  const ix = cx + look[0];
  const iy = cy + look[1];
  const y0 = Math.floor(cy - ry - 5);
  const y1 = Math.ceil(cy + ry + 5);
  const x0 = Math.floor(cx - rx - 4);
  const x1 = Math.ceil(cx + rx + 4);

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const ex = (px - cx) / rx;
      const ey = (py - cy) / ry;
      // leichte Schrägstellung, Außenwinkel etwas höher
      const ey2 = ey + ex * side * tilt;
      const d = ex * ex + ey2 * ey2;
      if (d < 1) {
        const top = clamp(-ey2, 0, 1);
        const shade = 0.78 + 0.22 * (1 - top) - 0.08 * top * top;
        let col = scale3(sclera, shade);
        const corner = smoothstep(0.6, 1, Math.abs(ex));
        col = v3(col, [0.72, 0.52, 0.48], corner * 0.3);
        const di = Math.hypot(px - ix, py - iy);
        if (di < irisR) {
          const t = di / irisR;
          const ang = Math.atan2(py - iy, px - ix);
          const streaks = 0.82 + 0.18 * fbm(Math.cos(ang) * 2 + 3, Math.sin(ang) * 2, 2, 7);
          let ic = scale3(iris, (0.5 + 0.8 * (1 - t)) * streaks);
          ic = v3(ic, [0.07, 0.05, 0.04], smoothstep(0.8, 1, t));
          // unten wärmer und heller
          ic = v3(ic, [iris[0] * 1.5 + 0.08, iris[1] * 1.2, iris[2] * 0.9], smoothstep(0.1, -0.9, (py - iy) / irisR) * 0.28);
          if (di < pupilR) ic = [0.035, 0.028, 0.024];
          col = ic;
          const hx = ix - irisR * 0.34;
          const hy = iy - irisR * 0.4;
          if (Math.hypot(px - hx, py - hy) < 1.5) col = [0.96, 0.96, 0.93];
          else if (Math.hypot(px - (ix + irisR * 0.34), py - (iy + irisR * 0.32)) < 0.75) col = v3(col, [0.8, 0.8, 0.75], 0.5);
        }
        put(buf, x, y, col, { spec: di < irisR ? 0.5 : 0.07, gloss: di < irisR ? 60 : 12, alpha: 1 });
      }
    }
  }

  // Obere Wimpernkante
  for (let x = Math.floor(cx - rx * 1.08); x <= cx + rx * 1.08; x++) {
    const ex = (x + 0.5 - cx) / rx;
    if (Math.abs(ex) > 1.06) continue;
    const arch = Math.sqrt(Math.max(0, 1 - ex * ex));
    const yUp = cy - ry * arch * 0.96 - ex * side * 1.6;
    for (let dy = -0.5; dy <= 2.2; dy += 0.5) {
      const y = Math.round(yUp + dy);
      const inward = dy < 0.7 ? 1 : 0.55;
      const edge = 1 - smoothstep(0.85, 1.06, Math.abs(ex));
      put(buf, x, y, lid, { alpha: clamp(0.75 * inward * edge) });
    }
  }
  // Äußere Wimpernspitzen
  if (lashes) {
    for (let k = 0; k < 3; k++) {
      const px = cx + side * (rx - 0.5 + k * 2.2);
      const py = cy - ry * 0.5 - k * 1.6;
      put(buf, Math.round(px), Math.round(py), lid, { alpha: 0.8 - k * 0.22 });
      put(buf, Math.round(px), Math.round(py) + 1, lid, { alpha: 0.45 - k * 0.12 });
    }
  }
  // Untere Lidkante: heller Rand und weicher Schatten darunter
  for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    const ex = (x + 0.5 - cx) / rx;
    const arch = Math.sqrt(Math.max(0, 1 - ex * ex));
    const yLow = cy + ry * arch * 0.98 - ex * side * 1.2;
    put(buf, x, Math.round(yLow), [0.93, 0.76, 0.68], { alpha: 0.32 });
    put(buf, x, Math.round(yLow) + 1, [0.55, 0.38, 0.34], { alpha: 0.14 });
  }
  // Lidfalte
  if (crease) {
    for (let x = Math.floor(cx - rx * 0.85); x <= cx + rx * 0.85; x++) {
      const ex = (x + 0.5 - cx) / rx;
      const arch = Math.sqrt(Math.max(0, 1 - ex * ex));
      const yc = cy - ry * 0.8 - arch * 4.5 - ex * side * 1.4;
      put(buf, x, Math.round(yc), [0.52, 0.36, 0.3], { alpha: 0.22 * (1 - Math.abs(ex) * 0.5) });
      put(buf, x, Math.round(yc) - 1, [0.88, 0.7, 0.61], { alpha: 0.1 });
    }
  }
}

// Mund mit Ober- und Unterlippe, Mundlinie und Schatten.
export function paintLips(buf, {
  cx, cy, halfWidth = 27,
  upper = [0.62, 0.37, 0.33],
  lower = [0.78, 0.47, 0.41],
  line = [0.32, 0.17, 0.15],
  upperDepth = 4.2,
  lowerDepth = 6.2,
  bow = 2.4,
  smile = 1.8,
  gloss = 26,
  shadow = 0.6,
} = {}) {
  const top = (t) => -upperDepth - bow * Math.exp(-(((Math.abs(t) - 0.3) / 0.24) ** 2)) + 3.0 * t * t;
  const mid = (t) => 0.5 - smile * t * t;
  const bottom = (t) => 1.8 + lowerDepth * Math.sqrt(Math.max(0, 1 - t * t * 0.9));
  for (let y = cy - 13; y <= cy + 15; y++) {
    for (let x = cx - halfWidth - 2; x <= cx + halfWidth + 2; x++) {
      const t = (x + 0.5 - cx) / halfWidth;
      if (Math.abs(t) > 1) continue;
      const yy = y + 0.5 - cy;
      const yTop = top(t);
      const yMid = mid(t);
      const yBot = bottom(t);
      if (yy >= yTop && yy < yMid) {
        const edge = smoothstep(yTop - 0.4, yTop + 0.9, yy) * smoothstep(yMid + 0.3, yMid - 0.8, yy);
        put(buf, x, y, scale3(upper, 0.92 + 0.14 * (1 - Math.abs(t))), { spec: 0.08, gloss: 16, alpha: edge * 0.95 });
      } else if (yy >= yMid && yy <= yBot) {
        const edge = smoothstep(yMid - 0.3, yMid + 0.8, yy) * smoothstep(yBot + 0.5, yBot - 1.0, yy);
        put(buf, x, y, scale3(lower, 0.94 + 0.12 * (1 - Math.abs(t))), { spec: 0.3, gloss, alpha: edge * 0.96 });
      }
      if (Math.abs(yy - yMid) < 1.15 && Math.abs(t) < 0.985) {
        put(buf, x, y, line, { alpha: 0.82 });
      }
      if (Math.abs(t) > 0.85 && Math.abs(yy - yMid) < 2.4) {
        put(buf, x, y, scale3(line, 1.35), { alpha: 0.4 });
      }
    }
  }
  // Schatten unter der Unterlippe
  for (let y = cy + 9; y <= cy + 17; y++) {
    for (let x = cx - halfWidth + 4; x <= cx + halfWidth - 4; x++) {
      const s = bell(x, y, cx, cy + 12, 14, 4);
      if (s > 0.03) multiply(buf, x, y, [0.8, 0.65, 0.62], s * shadow);
    }
  }
}

// Weicher Schatten / weiches Licht als Fläche.
export function softShadow(buf, cx, cy, rx, ry, color, alpha) {
  for (let y = Math.floor(cy - ry * 2); y <= cy + ry * 2; y++) {
    for (let x = Math.floor(cx - rx * 2); x <= cx + rx * 2; x++) {
      const b = bell(x, y, cx, cy, rx, ry);
      if (b > 0.02) multiply(buf, x, y, color, b * alpha);
    }
  }
}

export function softLight(buf, cx, cy, rx, ry, color, alpha) {
  for (let y = Math.floor(cy - ry * 2); y <= cy + ry * 2; y++) {
    for (let x = Math.floor(cx - rx * 2); x <= cx + rx * 2; x++) {
      const b = bell(x, y, cx, cy, rx, ry);
      if (b > 0.02) put(buf, x, y, color, { alpha: b * alpha });
    }
  }
}

// Braue als getaperter Bogen.
export function paintBrow(buf, {
  cx, cy, width = 38, rise = 9, thickness = 7, side = 1,
  color = [0.16, 0.11, 0.08], seed = 2, angle = 0,
} = {}) {
  const x0 = cx - width / 2;
  const x1 = cx + width / 2;
  for (let x = Math.floor(x0 - 3); x <= x1 + 3; x++) {
    const t = (x - x0) / width;
    if (t < -0.08 || t > 1.08) continue;
    const tt = clamp(t);
    // Bogen: innen kräftig, außen auslaufend
    const arc = Math.sin(tt * Math.PI) * rise + (1 - tt) * rise * 0.25;
    const yc = cy - arc + angle * (tt - 0.5);
    const th = thickness * (0.45 + 0.75 * Math.sin(clamp(tt * 1.05) * Math.PI)) * (1 - 0.35 * tt);
    for (let y = Math.floor(yc - th); y <= yc + th; y++) {
      const dy = Math.abs(y + 0.5 - yc);
      let cov = smoothstep(th + 0.6, th - 0.9, dy);
      // haarige Kante
      const n = fbm(x * 0.22, y * 0.35, 2, seed);
      cov *= 0.65 + n * 0.55;
      if (cov <= 0.02) continue;
      const strand = 0.75 + 0.5 * fbm(x * 0.3, y * 0.14, 2, seed + 3);
      put(buf, x, y, scale3(color, strand), { alpha: clamp(cov) * 0.95 });
    }
  }
}
