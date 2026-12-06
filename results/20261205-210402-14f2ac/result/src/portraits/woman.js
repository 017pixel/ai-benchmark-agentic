// Porträt 2: Die Frau.
import {
  W, H, clamp, smoothstep, ellipse, bell, fbm, noise, hash2, put, multiply, shade, createBuffer,
} from '../engine.js';
import {
  paintBackground, paintShoulders, paintNeck, paintFaceBase, addFaceHeight, paintEar, paintEye, paintBrow, paintLips, v3, scale3,
} from '../face-kit.js';

export function renderWoman() {
  const buf = createBuffer();
  const SKIN = [0.47, 0.3, 0.21];
  const f = {
    cx: 128, cy: 110, rx: 57, ry: 77, turn: 7, depth: 43,
    profile: [
      [0, 0.42], [0.05, 0.6], [0.14, 0.8], [0.28, 0.92], [0.4, 0.99],
      [0.52, 1.0], [0.64, 0.95], [0.74, 0.84], [0.83, 0.69],
      [0.9, 0.48], [0.96, 0.23], [1, 0],
    ],
  };

  const eyeY = 105;
  const eyeLX = 104;
  const eyeRX = 161;
  const noseX = 135;
  const mouthX = 133;
  const mouthY = 160;

  paintBackground(buf, {
    center: [0.09, 0.09, 0.098],
    edge: [0.032, 0.034, 0.04],
    halo: [0.032, 0.022, 0.016],
  });
  paintShoulders(buf, {
    y0: 205,
    topHalf: 50,
    bottomHalf: 116,
    color: [0.5, 0.36, 0.17],
    seed: 18,
    collar: [0.6, 0.45, 0.22],
  });
  paintNeck(buf, {
    top: 156, bottom: 216, topHalf: 17, bottomHalf: 25,
    skin: SKIN, shadow: 0.55, seed: 17,
  });

  paintEar(buf, { cx: 72, cy: 113, rx: 7.5, ry: 13.5, skin: SKIN, side: -1 });
  paintEar(buf, { cx: 185, cy: 113, rx: 8, ry: 14, skin: SKIN, side: 1 });

  paintFaceBase(buf, f, { skin: SKIN, spec: 0.07, gloss: 22, seed: 22 });

  addFaceHeight(buf, f, (ff, x, y) => {
    let dh = 0;
    dh += 3.4 * bell(x, y, eyeLX - 1, 90, 16, 6.5);
    dh += 3.4 * bell(x, y, eyeRX + 1, 90, 16, 6.5);
    dh -= 2.4 * bell(x, y, eyeLX, eyeY, 13.5, 8);
    dh -= 2.2 * bell(x, y, eyeRX, eyeY, 13.5, 8);
    dh += 3.4 * bell(x, y, noseX + 1, 114, 5, 19);
    dh += 5.0 * bell(x, y, noseX, 137, 8, 7);
    dh += 3.4 * bell(x, y, noseX - 9, 138, 5.5, 4.5);
    dh += 3.2 * bell(x, y, noseX + 9, 138, 5.0, 4.5);
    dh += 4.6 * bell(x, y, 94, 124, 21, 15);
    dh += 4.2 * bell(x, y, 165, 124, 21, 15);
    dh += 2.4 * bell(x, y, 99, 144, 21, 16);
    dh += 2.2 * bell(x, y, 160, 144, 21, 16);
    dh += 4.6 * bell(x, y, 130, 175, 15, 10);
    dh -= 1.6 * bell(x, y, noseX, 149, 4, 5);
    return dh;
  });

  paintEye(buf, {
    cx: eyeLX, cy: eyeY, rx: 15, ry: 8.6, side: -1,
    iris: [0.3, 0.18, 0.1], look: [0.5, 0.5],
    lid: [0.16, 0.09, 0.07], sclera: [0.85, 0.81, 0.75],
  });
  paintEye(buf, {
    cx: eyeRX, cy: eyeY, rx: 16, ry: 8.9, side: 1,
    iris: [0.32, 0.19, 0.11], look: [0.3, 0.5],
    lid: [0.16, 0.09, 0.07], sclera: [0.86, 0.82, 0.76],
  });

  paintBrow(buf, { cx: eyeLX - 1, cy: 88, width: 30, rise: 9.5, thickness: 4.2, side: -1, color: [0.13, 0.08, 0.06], seed: 14 });
  paintBrow(buf, { cx: eyeRX + 1, cy: 88, width: 32, rise: 9, thickness: 4.0, side: 1, color: [0.13, 0.08, 0.06], seed: 16 });

  // Nase
  for (let y = 130; y <= 148; y++) {
    for (let x = noseX - 15; x <= noseX + 15; x++) {
      const nl = ellipse(x, y, noseX - 8, 141, 3.0, 1.9, 0.9);
      const nr = ellipse(x, y, noseX + 8, 140.5, 2.7, 1.7, 0.9);
      const cov = Math.max(nl, nr);
      if (cov > 0) put(buf, x, y, [0.17, 0.085, 0.07], { alpha: cov * 0.8 });
      const sh = bell(x, y, noseX, 145, 8, 3.2);
      if (sh > 0.02) multiply(buf, x, y, [0.7, 0.56, 0.53], sh * 0.6);
      const wing = bell(x, y, noseX - 10.5, 139, 4, 4) + bell(x, y, noseX + 10.5, 139, 4, 4);
      if (wing > 0.02) multiply(buf, x, y, [0.8, 0.66, 0.62], wing * 0.4);
    }
  }

  paintLips(buf, {
    cx: mouthX, cy: mouthY, halfWidth: 24,
    upper: [0.5, 0.25, 0.23], lower: [0.64, 0.34, 0.3],
    line: [0.24, 0.11, 0.1], upperDepth: 4.6, lowerDepth: 7.0, bow: 2.2, smile: 2.2, gloss: 30,
  });

  // Hautdetails
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const under = bell(x, y, eyeLX, eyeY + 9, 13, 5) + bell(x, y, eyeRX, eyeY + 9, 12, 4.5);
      if (under > 0.03) multiply(buf, x, y, [0.72, 0.56, 0.54], under * 0.25);
      const blush = bell(x, y, 98, 134, 17, 13) + bell(x, y, 168, 134, 16, 12) + bell(x, y, noseX, 139, 7, 5) * 0.5;
      if (blush > 0.03) put(buf, x, y, [0.62, 0.25, 0.2], { alpha: blush * 0.08 });
      const pore = fbm(x * 0.85, y * 0.85, 2, 25);
      multiply(buf, x, y, [0.97 + pore * 0.05, 0.97 + pore * 0.05, 0.97 + pore * 0.05], 0.2);
    }
  }

  // Afro: große, lockige Silhouette.
  const HAIR_DARK = [0.085, 0.055, 0.042];
  const HAIR_LIGHT = [0.38, 0.25, 0.16];
  const afro = (x, y) => {
    const dx = (x + 0.5 - 131) / 86;
    const dy = (y + 0.5 - 90) / 77;
    let d = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    d += (fbm(Math.cos(ang) * 2.2 + 5, Math.sin(ang) * 2.2 + 5, 2, 41) - 0.5) * 0.14;
    d += (noise(ang * 3.2 + 9, 2, 43) - 0.5) * 0.06;
    return smoothstep(1.0, 0.93, d);
  };
  const hairline = (x) => {
    const u = (x + 0.5 - 128) / 57;
    return 63 + 9 * u * u + (noise(x * 0.11, 3, 48) - 0.5) * 3;
  };
  for (let y = 6; y < 178; y++) {
    for (let x = 34; x < 226; x++) {
      const m = afro(x, y);
      if (m <= 0.02) continue;
      const line = hairline(x);
      const inFace = Math.abs(x + 0.5 - 128) < 57 && y + 0.5 < f.cy + f.ry && y + 0.5 > f.cy - f.ry;
      if (inFace && y + 0.5 > line) continue;
      const clump = fbm(x * 0.23, y * 0.23, 3, 45);
      const fine = fbm(x * 0.7, y * 0.7, 2, 47);
      const curl = smoothstep(0.36, 0.7, clump);
      const k = curl * 0.72 + fine * 0.24;
      const sheen = bell(x, y, 94, 52, 38, 34) * 0.42 + bell(x, y, 168, 74, 30, 28) * 0.16;
      const col = v3(HAIR_DARK, HAIR_LIGHT, clamp(k + sheen));
      const dx = (x + 0.5 - 131) / 86;
      const dy = (y + 0.5 - 92) / 78;
      const dome = 26 * Math.sqrt(clamp(1 - dx * dx - dy * dy, 0, 1));
      put(buf, x, y, col, { height: dome + clump * 5, spec: 0.05, gloss: 8, alpha: m });
    }
  }
  // Babyhaare an der Stirn
  for (let k = 0; k < 14; k++) {
    const bx = 88 + k * 6;
    const by = hairline(bx) - 1;
    const len = 3 + hash2(k, 7, 51) * 4;
    for (let t = 0; t < len; t++) {
      const px = Math.round(bx + Math.sin(t * 0.9 + k) * 1.4);
      const py = Math.round(by + t);
      put(buf, px, py, HAIR_DARK, { alpha: 0.55 * (1 - t / len) });
    }
  }

  // Goldene Creolen
  for (const [ex, ey, rr] of [[70, 132, 8.5], [187, 130, 9]]) {
    for (let y = Math.floor(ey - rr - 3); y <= ey + rr + 3; y++) {
      for (let x = Math.floor(ex - rr - 3); x <= ex + rr + 3; x++) {
        const d = Math.hypot(x + 0.5 - ex, y + 0.5 - ey);
        const ring = smoothstep(2.6, 1.6, Math.abs(d - rr));
        if (ring <= 0) continue;
        const lit = clamp(0.45 + 0.55 * (1 - ((x - ex) / rr) * 0.5 - ((y - ey) / rr) * 0.7));
        put(buf, x, y, scale3([0.85, 0.63, 0.24], 0.6 + lit * 0.7), { spec: 0.6, gloss: 40, alpha: ring });
      }
    }
  }

  return shade(buf, { levels: 18, light: [-0.45, -0.52, 0.55] });
}
