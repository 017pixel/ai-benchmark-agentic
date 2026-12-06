// Porträt 1: Der Mann.
import {
  W, H, clamp, smoothstep, ellipse, bell, fbm, noise, put, multiply, shade, createBuffer,
} from '../engine.js';
import {
  paintBackground, paintShoulders, paintNeck, paintFaceBase, addFaceHeight, paintEar, paintEye, paintBrow, paintLips, softShadow, v3,
} from '../face-kit.js';

export function renderMan() {
  const buf = createBuffer();
  const SKIN = [0.85, 0.62, 0.46];
  const f = {
    cx: 128, cy: 108, rx: 59, ry: 79, turn: -7, depth: 46,
    profile: [
      [0, 0.4], [0.05, 0.6], [0.14, 0.8], [0.28, 0.93], [0.4, 1.0],
      [0.52, 0.985], [0.62, 0.94], [0.72, 0.87], [0.8, 0.8],
      [0.87, 0.68], [0.93, 0.48], [0.97, 0.24], [1, 0],
    ],
  };

  const eyeY = 104;
  const eyeLX = 92;
  const eyeRX = 154;
  const noseX = 121;
  const mouthX = 124;
  const mouthY = 157;

  paintBackground(buf, {
    center: [0.082, 0.092, 0.101],
    edge: [0.03, 0.035, 0.041],
    halo: [0.03, 0.024, 0.018],
  });
  paintShoulders(buf, {
    y0: 203,
    topHalf: 54,
    bottomHalf: 124,
    color: [0.155, 0.155, 0.152],
    seed: 8,
    collar: [0.21, 0.205, 0.195],
  });
  paintNeck(buf, {
    top: 152, bottom: 214, topHalf: 19, bottomHalf: 27,
    skin: SKIN, shadow: 0.6, seed: 7,
  });

  // Ohren (das Gesicht überdeckt später die Innenhälften).
  paintEar(buf, { cx: 69, cy: 111, rx: 8, ry: 15, skin: SKIN, side: -1 });
  paintEar(buf, { cx: 188, cy: 111, rx: 8.5, ry: 15.5, skin: SKIN, side: 1 });

  paintFaceBase(buf, f, { skin: SKIN, spec: 0.045, gloss: 15, seed: 12 });

  addFaceHeight(buf, f, (ff, x, y) => {
    let dh = 0;
    dh += 4.2 * bell(x, y, eyeLX - 2, 88, 19, 7);
    dh += 4.2 * bell(x, y, eyeRX + 2, 88, 19, 7);
    dh -= 2.6 * bell(x, y, eyeLX, eyeY, 14, 8);
    dh -= 2.4 * bell(x, y, eyeRX, eyeY, 14, 8);
    dh += 5.2 * bell(x, y, noseX + 2, 111, 5.5, 21);
    dh += 8.2 * bell(x, y, noseX, 135, 8.5, 7.5);
    dh += 3.2 * bell(x, y, noseX - 9, 136, 5, 5);
    dh += 3.0 * bell(x, y, noseX + 9, 136, 4.5, 5);
    dh += 5.2 * bell(x, y, 92, 124, 22, 16);
    dh += 4.4 * bell(x, y, 165, 124, 22, 16);
    dh += 2.8 * bell(x, y, 96, 143, 23, 17);
    dh += 2.6 * bell(x, y, 160, 143, 23, 17);
    dh += 6.0 * bell(x, y, 127, 174, 18, 12);
    dh -= 1.8 * bell(x, y, noseX, 148, 4, 5);
    return dh;
  });

  // Augen
  paintEye(buf, {
    cx: eyeLX, cy: eyeY, rx: 15.5, ry: 8.2, side: -1,
    iris: [0.44, 0.28, 0.15], look: [0.6, 0.5],
    lid: [0.24, 0.15, 0.11], sclera: [0.87, 0.84, 0.79],
  });
  paintEye(buf, {
    cx: eyeRX, cy: eyeY, rx: 14.5, ry: 7.8, side: 1,
    iris: [0.41, 0.26, 0.14], look: [0.2, 0.5],
    lid: [0.24, 0.15, 0.11], sclera: [0.85, 0.82, 0.77],
  });

  // Brauen
  paintBrow(buf, { cx: eyeLX - 1, cy: 86, width: 36, rise: 9.5, thickness: 5.4, side: -1, color: [0.18, 0.12, 0.08], seed: 4 });
  paintBrow(buf, { cx: eyeRX + 1, cy: 86, width: 38, rise: 9, thickness: 5.0, side: 1, color: [0.18, 0.12, 0.08], seed: 6 });

  // Weiche Schatten geben dem Gesicht Tiefe.
  softShadow(buf, eyeLX, 93, 16, 4.5, [0.72, 0.56, 0.5], 0.4);
  softShadow(buf, eyeRX, 93, 15, 4.2, [0.72, 0.56, 0.5], 0.38);
  softShadow(buf, noseX + 7, 126, 4, 17, [0.72, 0.58, 0.54], 0.4);
  softShadow(buf, noseX - 3, 120, 3, 14, [0.9, 0.78, 0.7], 0.15);

  // Nasenlöcher und Schatten
  for (let y = 130; y <= 148; y++) {
    for (let x = noseX - 15; x <= noseX + 15; x++) {
      const nl = ellipse(x, y, noseX - 9, 140, 3.2, 2.0, 0.9);
      const nr = ellipse(x, y, noseX + 9, 139.5, 2.8, 1.7, 0.9);
      const cov = Math.max(nl, nr);
      if (cov > 0) put(buf, x, y, [0.24, 0.13, 0.11], { alpha: cov * 0.85 });
      const sh = bell(x, y, noseX, 144, 8.5, 3.2);
      if (sh > 0.02) multiply(buf, x, y, [0.78, 0.66, 0.64], sh * 0.55);
      const wing = bell(x, y, noseX - 11, 138, 4, 4) + bell(x, y, noseX + 11, 138, 4, 4);
      if (wing > 0.02) multiply(buf, x, y, [0.88, 0.78, 0.75], wing * 0.35);
    }
  }

  // Lippen
  paintLips(buf, {
    cx: mouthX, cy: mouthY, halfWidth: 27,
    upper: [0.62, 0.37, 0.33], lower: [0.78, 0.47, 0.41],
    line: [0.32, 0.17, 0.15], gloss: 26,
  });

  // Bartschatten / Stoppeln
  for (let y = 100; y < 190; y++) {
    for (let x = 45; x < 212; x++) {
      const v = (y + 0.5 - (f.cy - f.ry)) / (2 * f.ry);
      const jaw = smoothstep(0.64, 0.74, v) * (1 - smoothstep(0.93, 1.0, v));
      const stache = bell(x, y, noseX + 1, 148, 12, 4.5) * 0.85;
      const side = smoothstep(0.62, 0.75, Math.abs(x + 0.5 - 128) / 62) * smoothstep(0.55, 0.62, v) * (1 - smoothstep(0.8, 0.88, v));
      const region = Math.max(jaw, stache, side);
      if (region <= 0.02) continue;
      const n = fbm(x * 0.55, y * 0.55, 2, 21);
      const a = region * (0.06 + 0.16 * n);
      multiply(buf, x, y, [0.76, 0.66, 0.62], clamp(a, 0, 0.24));
    }
  }

  // Hautdetails: Augenringe, Wangen, Poren
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const under = bell(x, y, eyeLX, eyeY + 9, 14, 5) + bell(x, y, eyeRX, eyeY + 9, 13, 4.5);
      if (under > 0.03) multiply(buf, x, y, [0.82, 0.68, 0.66], under * 0.2);
      const blush = bell(x, y, 96, 132, 18, 13) + bell(x, y, 162, 132, 17, 12) + bell(x, y, noseX, 137, 8, 6) * 0.6;
      if (blush > 0.03) put(buf, x, y, [0.85, 0.44, 0.38], { alpha: blush * 0.06 });
      const pore = fbm(x * 0.9, y * 0.9, 2, 15);
      multiply(buf, x, y, [0.975 + pore * 0.045, 0.975 + pore * 0.045, 0.975 + pore * 0.045], 0.22);
    }
  }

  // Haare: kurzer, seitlich gescheitelter Schnitt.
  const HAIR_DARK = [0.1, 0.064, 0.047];
  const HAIR_LIGHT = [0.46, 0.31, 0.2];
  const hairline = (x) => {
    const u = (x + 0.5 - 128) / 62;
    const au = Math.abs(u);
    let line = 57 + 13 * smoothstep(0.32, 0.98, au) - 3.5 * (1 - au);
    line += 2.5 * smoothstep(0.1, 0.7, u);
    line += (noise(x * 0.09, 7, 5) - 0.5) * 3.2;
    return line;
  };
  // Schatten der Haare auf der Stirn
  for (let y = 40; y < 95; y++) {
    for (let x = 60; x < 200; x++) {
      const line = hairline(x);
      if (y + 0.5 <= line) continue;
      const fade = 1 - smoothstep(0, 12, y + 0.5 - line);
      if (fade > 0.02) multiply(buf, x, y, [0.72, 0.62, 0.58], fade * 0.28);
    }
  }
  for (let y = 12; y < 135; y++) {
    for (let x = 52; x < 204; x++) {
      const outer = ellipse(x, y, 130, 99, 63, 82, 2.2);
      if (outer <= 0) continue;
      const line = hairline(x);
      let m = outer * (1 - smoothstep(line - 0.7, line + 0.7, y + 0.5));
      const side = outer * smoothstep(48, 57, Math.abs(x + 0.5 - 128)) * smoothstep(127, 112, y) * 0.95;
      m = Math.max(m, side);
      if (m <= 0.02) continue;
      const strand = fbm(x * 0.17, y * 0.05, 3, 31);
      const fine = fbm(x * 0.65, y * 0.22, 2, 35);
      let k = Math.pow(strand, 1.5) * 0.85 + fine * 0.25;
      // Scheitel links
      const part = Math.exp(-(((x - 101) / 3.5) ** 2)) * smoothstep(52, 20, y) * 0.5;
      k *= 1 - part;
      const sheen = bell(x, y, 92, 44, 34, 26) * 0.45 + bell(x, y, 152, 58, 40, 35) * 0.22;
      const col = v3(HAIR_DARK, HAIR_LIGHT, clamp(k + sheen));
      const hh = skullHeight(f, x, y) + 3.5 + strand * 3;
      put(buf, x, y, col, { height: hh, spec: 0.09, gloss: 11, alpha: m });
    }
  }

  // Ein paar lose Strähnen über der Stirn.
  for (let k = 0; k < 7; k++) {
    const sx = 84 + k * 7 + noise(k, 1, 9) * 6;
    const sy = 56 - noise(k, 2, 9) * 7;
    for (let t = 0; t < 10; t++) {
      const px = Math.round(sx + t * 0.7 + Math.sin(t * 0.7 + k) * 1.2);
      const py = Math.round(sy + t * 0.65);
      put(buf, px, py, [HAIR_DARK[0] * 1.4, HAIR_DARK[1] * 1.3, HAIR_DARK[2] * 1.2], { alpha: 0.5 * (1 - t / 10) });
    }
  }

  return shade(buf, { levels: 18, light: [-0.45, -0.52, 0.55] });
}

// Schädelwölbung, auch außerhalb der Gesichtsfläche nutzbar.
function skullHeight(f, x, y) {
  const dx = (x + 0.5 - (f.cx + f.turn * 0.15)) / (f.rx * 1.04);
  const dy = (y + 0.5 - (f.cy - f.ry * 0.08)) / (f.ry * 1.03);
  return f.depth * Math.sqrt(clamp(1 - dx * dx - dy * dy, 0, 1));
}
