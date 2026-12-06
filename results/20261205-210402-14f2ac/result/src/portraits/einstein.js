// Porträt 3: Die berühmte Person – Albert Einstein.
import {
  W, clamp, mix, smoothstep, ellipse, bell, fbm, noise, hash2, put, multiply, shade, createBuffer,
} from '../engine.js';
import {
  paintBackground, paintShoulders, paintNeck, paintFaceBase, addFaceHeight, paintEar, paintEye, paintBrow, paintLips, v3,
} from '../face-kit.js';

export function renderEinstein() {
  const buf = createBuffer();
  const SKIN = [0.9, 0.73, 0.61];
  const f = {
    cx: 128, cy: 108, rx: 57, ry: 78, turn: -5, depth: 44,
    profile: [
      [0, 0.42], [0.05, 0.6], [0.14, 0.8], [0.28, 0.92], [0.4, 0.99],
      [0.52, 1.0], [0.64, 0.96], [0.74, 0.88], [0.83, 0.74],
      [0.9, 0.54], [0.96, 0.28], [1, 0],
    ],
  };

  const eyeY = 102;
  const eyeLX = 98;
  const eyeRX = 152;
  const noseX = 124;
  const mouthX = 125;
  const mouthY = 158;

  paintBackground(buf, {
    center: [0.085, 0.09, 0.098],
    edge: [0.03, 0.033, 0.038],
    halo: [0.028, 0.024, 0.02],
  });
  paintShoulders(buf, {
    y0: 204,
    topHalf: 50,
    bottomHalf: 118,
    color: [0.185, 0.185, 0.19],
    seed: 28,
    collar: [0.24, 0.24, 0.245],
  });
  paintNeck(buf, {
    top: 154, bottom: 214, topHalf: 19, bottomHalf: 28,
    skin: SKIN, shadow: 0.6, seed: 27,
  });

  paintEar(buf, { cx: 71, cy: 111, rx: 9, ry: 17, skin: SKIN, side: -1 });
  paintEar(buf, { cx: 186, cy: 111, rx: 9.5, ry: 17.5, skin: SKIN, side: 1 });

  paintFaceBase(buf, f, { skin: SKIN, spec: 0.04, gloss: 12, seed: 32 });

  addFaceHeight(buf, f, (ff, x, y) => {
    let dh = 0;
    dh += 4.2 * bell(x, y, eyeLX - 1, 88, 19, 7);
    dh += 4.2 * bell(x, y, eyeRX + 1, 88, 19, 7);
    dh -= 2.8 * bell(x, y, eyeLX, eyeY, 13.5, 8);
    dh -= 2.6 * bell(x, y, eyeRX, eyeY, 13.5, 8);
    dh += 5.0 * bell(x, y, noseX + 2, 112, 6, 22);
    dh += 8.5 * bell(x, y, noseX, 139, 9.5, 8);
    dh += 4.2 * bell(x, y, noseX - 11, 140, 6, 5);
    dh += 4.0 * bell(x, y, noseX + 11, 140, 6, 5);
    dh += 4.6 * bell(x, y, 94, 126, 22, 16);
    dh += 4.2 * bell(x, y, 162, 126, 22, 16);
    dh += 3.2 * bell(x, y, 97, 146, 22, 18);
    dh += 3.0 * bell(x, y, 158, 146, 22, 18);
    dh += 5.0 * bell(x, y, 127, 176, 16, 11);
    dh -= 1.8 * bell(x, y, noseX, 151, 4.5, 5);
    return dh;
  });

  paintEye(buf, {
    cx: eyeLX, cy: eyeY, rx: 13.5, ry: 7.2, side: -1,
    iris: [0.34, 0.23, 0.14], look: [0.3, 0.4],
    lid: [0.3, 0.2, 0.16], sclera: [0.85, 0.8, 0.73], tilt: -0.06,
  });
  paintEye(buf, {
    cx: eyeRX, cy: eyeY, rx: 13, ry: 7.0, side: 1,
    iris: [0.32, 0.21, 0.13], look: [0.2, 0.4],
    lid: [0.3, 0.2, 0.16], sclera: [0.84, 0.79, 0.72], tilt: -0.06,
  });

  paintBrow(buf, { cx: eyeLX - 1, cy: 86, width: 32, rise: 8, thickness: 7.2, side: -1, color: [0.78, 0.76, 0.72], seed: 24 });
  paintBrow(buf, { cx: eyeRX + 1, cy: 86, width: 34, rise: 7.5, thickness: 7.0, side: 1, color: [0.78, 0.76, 0.72], seed: 26 });

  // Nase
  for (let y = 132; y <= 150; y++) {
    for (let x = noseX - 17; x <= noseX + 17; x++) {
      const nl = ellipse(x, y, noseX - 10, 143, 3.4, 2.1, 0.9);
      const nr = ellipse(x, y, noseX + 10, 142.5, 3.0, 1.9, 0.9);
      const cov = Math.max(nl, nr);
      if (cov > 0) put(buf, x, y, [0.28, 0.16, 0.13], { alpha: cov * 0.85 });
      const sh = bell(x, y, noseX, 147, 9, 3.4);
      if (sh > 0.02) multiply(buf, x, y, [0.78, 0.64, 0.6], sh * 0.55);
      const wing = bell(x, y, noseX - 12, 141, 4.5, 4.5) + bell(x, y, noseX + 12, 141, 4.5, 4.5);
      if (wing > 0.02) multiply(buf, x, y, [0.84, 0.71, 0.67], wing * 0.4);
    }
  }

  paintLips(buf, {
    cx: mouthX, cy: mouthY + 2, halfWidth: 22,
    upper: [0.66, 0.42, 0.36], lower: [0.75, 0.5, 0.43],
    line: [0.38, 0.22, 0.18], upperDepth: 3.4, lowerDepth: 4.6, bow: 1.8, smile: 2.6, gloss: 18,
  });

  // Falten
  const crease = (fn, from, to, alpha, dark = [0.5, 0.34, 0.28], light = [0.98, 0.86, 0.76]) => {
    for (let x = from; x <= to; x++) {
      const yy = fn(x);
      if (yy === null) continue;
      multiply(buf, x, Math.round(yy), dark, alpha);
      put(buf, x, Math.round(yy) + 1, light, { alpha: alpha * 0.5 });
    }
  };
  // Stirnfalten
  crease((x) => 70 + 4 * Math.sin((x - 96) / 30) - Math.abs(x - 127) * 0.04, 96, 158, 0.28);
  crease((x) => 78 + 3 * Math.sin((x - 96) / 26) - Math.abs(x - 127) * 0.04, 94, 160, 0.24);
  crease((x) => 86 + 2 * Math.sin((x - 96) / 22), 96, 156, 0.2);
  // Krähenfüße
  for (const [ex, dir] of [[eyeLX - 14, -1], [eyeRX + 13, 1]]) {
    for (let k = 0; k < 3; k++) {
      for (let t = 0; t < 6; t++) {
        const px = Math.round(ex + dir * (t + 1));
        const py = Math.round(eyeY + 1 + k * 2.4 - t * 0.55 + k * 0.3);
        multiply(buf, px, py, [0.62, 0.45, 0.4], 0.18 * (1 - t / 6));
      }
    }
  }
  // Tränensäcke
  for (let y = eyeY + 7; y <= eyeY + 14; y++) {
    for (let x = 0; x < W; x++) {
      const bag = bell(x, y, eyeLX, eyeY + 10, 13, 3.5) + bell(x, y, eyeRX, eyeY + 10, 12, 3.2);
      if (bag > 0.03) {
        multiply(buf, x, y, [0.74, 0.58, 0.53], bag * 0.5);
        if (y === Math.round(eyeY + 13)) put(buf, x, y, [0.98, 0.84, 0.73], { alpha: bag * 0.35 });
      }
    }
  }
  // Nasolabialfalten
  for (let t = 0; t <= 1; t += 0.01) {
    const x = Math.round(mix(noseX - 10, mouthX - 20, t));
    const y = Math.round(mix(144, 160, t) + Math.sin(t * Math.PI) * 3);
    multiply(buf, x, y, [0.6, 0.44, 0.4], 0.28 * (1 - t * 0.3));
    multiply(buf, x + 1, y, [0.7, 0.54, 0.48], 0.16);
  }
  // Altersflecken
  for (let k = 0; k < 26; k++) {
    const x = Math.round(70 + hash2(k, 1, 71) * 116);
    const y = Math.round(64 + hash2(k, 2, 73) * 70);
    const a = 0.05 + hash2(k, 3, 75) * 0.08;
    put(buf, x, y, [0.55, 0.38, 0.28], { alpha: a });
    if (hash2(k, 4, 77) > 0.5) put(buf, x + 1, y, [0.55, 0.38, 0.28], { alpha: a * 0.6 });
  }

  // Wilder weißer Haarkranz
  const HAIR_SHADOW = [0.34, 0.35, 0.38];
  const HAIR_LIGHT = [0.91, 0.9, 0.85];
  const outer = (x, y) => {
    const dx = (x + 0.5 - 128) / 73;
    const dy = (y + 0.5 - 94) / 67;
    let d = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    d += (fbm(Math.cos(ang) * 2.5 + 8, Math.sin(ang) * 2.5 + 8, 2, 61) - 0.5) * 0.16;
    d += (noise(ang * 4 + 2, 5, 63) - 0.5) * 0.07;
    return smoothstep(1.02, 0.9, d);
  };
  const hairline = (x) => {
    const u = (x + 0.5 - 128) / 57;
    return 56 + 8 * Math.pow(Math.abs(u), 1.6) + (noise(x * 0.1, 4, 65) - 0.5) * 4;
  };
  for (let y = 12; y < 142; y++) {
    for (let x = 46; x < 212; x++) {
      const m = outer(x, y);
      if (m <= 0.02) continue;
      const line = hairline(x);
      const inFace = Math.abs(x + 0.5 - 128) < 57 && y + 0.5 > f.cy - f.ry && y + 0.5 < f.cy + f.ry;
      if (inFace && y + 0.5 > line) continue;
      if (y + 0.5 > line + 8 && Math.abs(x + 0.5 - 128) < 64) continue;
      const strand = fbm(x * 0.28, y * 0.14, 3, 67);
      const fine = fbm(x * 0.8, y * 0.5, 2, 69);
      const k = clamp(Math.pow(strand, 1.1) * 0.85 + fine * 0.24);
      let col = v3(HAIR_SHADOW, HAIR_LIGHT, k);
      // dunklere Wurzeln an der Stirn
      const root = smoothstep(line + 9, line, y + 0.5);
      col = v3(col, HAIR_SHADOW, root * 0.35);
      const dx = (x + 0.5 - 128) / 73;
      const dy = (y + 0.5 - 94) / 67;
      const dome = 26 * Math.sqrt(clamp(1 - dx * dx - dy * dy, 0, 1));
      put(buf, x, y, col, { height: dome + strand * 4, spec: 0.04, gloss: 6, alpha: m });
    }
  }
  // Einzelne wilde Strähnen
  for (let k = 0; k < 70; k++) {
    const ang = hash2(k, 5, 81) * Math.PI * 2;
    const rad = 0.92 + hash2(k, 6, 83) * 0.2;
    const sx = 128 + Math.cos(ang) * 73 * rad;
    const sy = 94 + Math.sin(ang) * 69 * rad;
    if (sy > 146) continue;
    const len = 4 + hash2(k, 7, 85) * 10;
    const bend = (hash2(k, 8, 87) - 0.5) * 1.6;
    const bright = 0.65 + hash2(k, 9, 89) * 0.3;
    for (let t = 0; t < len; t++) {
      const px = Math.round(sx + Math.cos(ang) * t + Math.cos(ang + 1.57) * Math.sin(t * 0.35) * bend * t * 0.3);
      const py = Math.round(sy + Math.sin(ang) * t + Math.sin(ang + 1.57) * Math.sin(t * 0.35) * bend * t * 0.3);
      put(buf, px, py, [bright, bright, bright * 0.97], { alpha: 0.5 * (1 - t / len) });
    }
  }

  // Schnurrbart: zwei breite, leicht hängende Flügel.
  for (let y = 145; y <= 164; y++) {
    for (let x = 100; x <= 156; x++) {
      const u = (x + 0.5 - 128) / 27;
      if (Math.abs(u) > 1) continue;
      const yc = 151.5 + 2.8 * u * u;
      const th = 3.8 * Math.sqrt(Math.max(0, 1 - u * u * 0.72));
      const m = smoothstep(th + 0.6, th - 0.8, Math.abs(y + 0.5 - yc));
      if (m <= 0.05) continue;
      const strand = fbm(x * 0.55, y * 0.32, 2, 91);
      const col = v3([0.45, 0.46, 0.47], [0.95, 0.94, 0.89], strand);
      put(buf, x, y, col, { height: f.depth * 0.3 + m * 4.5, spec: 0.03, gloss: 6, alpha: m });
      if (y + 0.5 > yc + th * 0.4) multiply(buf, x, y, [0.72, 0.7, 0.68], m * 0.25);
    }
  }
  // Schatten unter dem Schnurrbart
  for (let y = 156; y <= 164; y++) {
    for (let x = 108; x <= 148; x++) {
      const s = bell(x, y, 128, 159, 16, 3);
      if (s > 0.03) multiply(buf, x, y, [0.7, 0.55, 0.5], s * 0.35);
    }
  }
  // Mundwinkel-Schatten
  put(buf, mouthX - 20, mouthY + 1, [0.45, 0.28, 0.23], { alpha: 0.4 });
  put(buf, mouthX + 20, mouthY + 1, [0.45, 0.28, 0.23], { alpha: 0.35 });

  // Halsfalten
  for (const yy of [176, 184, 192]) {
    for (let x = 104; x <= 154; x++) {
      const a = smoothstep(104, 120, x) * smoothstep(154, 138, x) * 0.2;
      multiply(buf, x, yy, [0.7, 0.55, 0.5], a);
    }
  }

  return shade(buf, { levels: 18, light: [-0.45, -0.52, 0.55] });
}
