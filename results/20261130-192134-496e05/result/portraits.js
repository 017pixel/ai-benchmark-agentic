const W = 256;
const H = 256;

function clamp(v, a, b) {
  return v < a ? a : v > b ? b : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function hex(rgb) {
  const n = parseInt(rgb.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
}

function mix(a, b, t) {
  return [
    Math.round(lerp(a[0], b[0], t)),
    Math.round(lerp(a[1], b[1], t)),
    Math.round(lerp(a[2], b[2], t)),
    255,
  ];
}

function makeCtx(canvas) {
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(W, H);
  const d = img.data;
  const put = (x, y, c) => {
    x = x | 0;
    y = y | 0;
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 4;
    d[i] = c[0];
    d[i + 1] = c[1];
    d[i + 2] = c[2];
    d[i + 3] = c[3];
  };
  const get = (x, y) => {
    x = x | 0;
    y = y | 0;
    if (x < 0 || y < 0 || x >= W || y >= H) return [0, 0, 0, 0];
    const i = (y * W + x) * 4;
    return [d[i], d[i + 1], d[i + 2], d[i + 3]];
  };
  const blend = (x, y, c, a) => {
    const g = get(x, y);
    if (g[3] === 0) { put(x, y, [c[0], c[1], c[2], Math.round(a * 255)]); return; }
    put(x, y, mix(g, c, a));
  };
  return { ctx, img, d, put, get, blend };
}

function fill(bg, p) {
  for (let i = 0; i < p.d.length; i += 4) {
    p.d[i] = bg[0]; p.d[i + 1] = bg[1]; p.d[i + 2] = bg[2]; p.d[i + 3] = 255;
  }
}

function ellipse(p, cx, cy, rx, ry, colorFn) {
  const x0 = Math.floor(cx - rx - 1), x1 = Math.ceil(cx + rx + 1);
  const y0 = Math.floor(cy - ry - 1), y1 = Math.ceil(cy + ry + 1);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1) {
        const c = colorFn(x, y, dx, dy);
        if (c) p.put(x, y, c);
      }
    }
  }
}

function rect(p, x, y, w, h, c) {
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) p.put(xx, yy, c);
}

function circle(p, cx, cy, r, colorFn) { ellipse(p, cx, cy, r, r, colorFn); }

function shadeRamp(base, light, dark, t) {
  // t 0=dark, 0.5=base, 1=light
  if (t < 0.5) return mix(dark, base, t * 2);
  return mix(base, light, (t - 0.5) * 2);
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function hash2(x, y) {
  let n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function drawBackground(p, top, bottom) {
  for (let y = 0; y < H; y++) {
    const t = y / (H - 1);
    const c = mix(top, bottom, t);
    // subtle noise
    const n = (hash2(y, 13) - 0.5) * 6;
    for (let x = 0; x < W; x++) {
      const n2 = (hash2(x, y) - 0.5) * 4;
      p.put(x, y, [clamp(c[0] + n + n2, 0, 255), clamp(c[1] + n + n2, 0, 255), clamp(c[2] + n + n2, 0, 255), 255]);
    }
  }
}

function drawShoulders(p, cy, skinDark, cloth, clothDark) {
  for (let y = cy; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dx = (x - 128) / 140;
      const dy = (y - cy) / 60;
      const v = dx * dx * 0.7 + dy * dy;
      if (v < 1) {
        const t = clamp((y - cy) / 50, 0, 1);
        const c = mix(cloth, clothDark, t * 0.7 + Math.abs(dx) * 0.2);
        p.put(x, y, c);
      }
    }
  }
  // neck
  const nx = 124, nw = 34;
  for (let y = 168; y < 210; y++) {
    const t = (y - 168) / 42;
    const w = nw + t * 16;
    for (let x = Math.floor(nx - w / 2 + 6); x < Math.ceil(nx + w / 2 + 6); x++) {
      const dx = (x - (nx + 6)) / (w / 2);
      if (Math.abs(dx) <= 1) {
        const shade = 0.45 - dx * 0.15 - t * 0.1;
        p.put(x, y, shadeRamp(skinDark[1], skinDark[0], skinDark[2], shade));
      }
    }
  }
}

function headMask(x, y, cx, cy, rx, ry, angle) {
  // angled head: shift center slightly and squash far side
  const cos = Math.cos(angle), sin = Math.sin(angle);
  let dx = x - cx, dy = y - cy;
  const rx2 = dx * cos + dy * sin;
  const ry2 = -dx * sin + dy * cos;
  // make the left side (far side when turned right) narrower
  const side = rx2 < 0 ? 0.88 : 1.0;
  // jaw taper
  const jawT = smoothstep(-0.2, 1.0, ry2 / ry);
  const jawW = 1 - jawT * 0.28;
  // chin
  const chin = ry2 > 0 ? Math.pow(Math.max(0, ry2 / ry - 0.55) / 0.45, 1.5) * 0.18 : 0;
  const nx = rx2 / (rx * side * jawW);
  const ny = ry2 / (ry * (1 + chin * 0.1));
  // forehead flatten
  const topFlat = ry2 < -ry * 0.55 ? Math.pow((-ry2 / ry - 0.55) / 0.45, 2) * 0.15 : 0;
  return nx * nx + ny * ny + topFlat <= 1;
}

function headNormal(x, y, cx, cy, rx, ry, angle) {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  let dx = x - cx, dy = y - cy;
  const rx2 = dx * cos + dy * sin;
  const ry2 = -dx * sin + dy * cos;
  const side = rx2 < 0 ? 0.88 : 1.0;
  const jawT = smoothstep(-0.2, 1.0, ry2 / ry);
  const jawW = 1 - jawT * 0.28;
  const nx = rx2 / (rx * side * jawW);
  const ny = ry2 / ry;
  return { nx, ny, rx2, ry2 };
}

function paintHead(p, cfg) {
  const { cx, cy, rx, ry, angle, skin, skinLight, skinDark, skinDeep, bgTop, bgBot } = cfg;
  drawBackground(p, bgTop, bgBot);

  // shoulders
  for (let y = 175; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dx = (x - 128) / 150;
      const dy = (y - 195) / 55;
      if (dx * dx * 0.8 + dy * dy < 1) {
        const t = clamp((y - 175) / 70, 0, 1);
        const side = (x - 128) / 150;
        const base = mix(cfg.cloth, cfg.clothDark, t * 0.6);
        const shade = side * 0.08 + (hash2(x, y) - 0.5) * 3;
        p.put(x, y, [clamp(base[0] - shade * 30, 0, 255), clamp(base[1] - shade * 30, 0, 255), clamp(base[2] - shade * 30, 0, 255), 255]);
      }
    }
  }

  // neck
  for (let y = 155; y < 210; y++) {
    const t = (y - 155) / 55;
    const w = 22 + t * 14;
    const ncx = cx + 4;
    for (let x = 0; x < W; x++) {
      const dx = (x - ncx) / w;
      if (Math.abs(dx) < 1) {
        const ny = Math.sqrt(1 - dx * dx);
        const light = 0.55 + ny * 0.15 - dx * 0.18 - t * 0.12;
        const c = shadeRamp(skin, skinLight, skinDark, light);
        p.put(x, y, c);
      }
    }
  }

  // ear (far/left)
  ellipse(p, cx - rx * 0.82, cy + 8, 10, 18, (x, y, dx, dy) => {
    const l = 0.45 - dx * 0.2 - dy * 0.1;
    return shadeRamp(skin, skinLight, skinDark, l);
  });
  // ear inner
  ellipse(p, cx - rx * 0.80, cy + 9, 5, 10, (x, y, dx, dy) => {
    const l = 0.35 - dx * 0.1;
    return shadeRamp(skinDark, skin, skinDeep, l);
  });

  // head base
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!headMask(x, y, cx, cy, rx, ry, angle)) continue;
      const n = headNormal(x, y, cx, cy, rx, ry, angle);
      // lighting from top-right
      let light = 0.52 - n.ny * 0.18 + n.nx * 0.16;
      // ambient occlusion at edges
      const edge = 1 - (n.nx * n.nx + n.ny * n.ny);
      light += edge * 0.05;
      // cheek/jaw shadow
      if (n.ny > 0.25) light -= (n.ny - 0.25) * 0.25;
      if (n.nx < -0.3) light -= (-n.nx - 0.3) * 0.3;
      // subtle texture
      light += (hash2(x, y) - 0.5) * 0.03;
      const c = shadeRamp(skin, skinLight, skinDeep, clamp(light, 0, 1));
      p.put(x, y, c);
    }
  }

  // ear (near/right) on top
  ellipse(p, cx + rx * 0.86, cy + 8, 10, 18, (x, y, dx, dy) => {
    const l = 0.55 - dx * 0.1 - dy * 0.1;
    return shadeRamp(skin, skinLight, skinDark, l);
  });
  ellipse(p, cx + rx * 0.84, cy + 9, 5, 10, (x, y, dx, dy) => {
    return shadeRamp(skinDark, skin, skinDeep, 0.35);
  });

  return { cx, cy, rx, ry, angle };
}

function drawEye(p, ex, ey, w, h, irisColor, white, lid, pupil) {
  // socket shadow
  ellipse(p, ex, ey, w + 5, h + 5, (x, y, dx, dy) => {
    const d = dx * dx + dy * dy;
    const a = smoothstep(1, 0.2, d) * 0.18;
    return mix(p.get(x, y), lid, a);
  });
  // sclera
  ellipse(p, ex, ey, w, h, (x, y, dx, dy) => {
    const d = dx * dx + dy * dy;
    if (d > 1) return null;
    const shade = 0.9 - Math.abs(dy) * 0.3 - Math.abs(dx) * 0.1;
    return mix(lid, white, clamp(shade, 0, 1));
  });
  // iris
  const ir = h * 0.95;
  ellipse(p, ex, ey + 1, ir, ir, (x, y, dx, dy) => {
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d > 1) return null;
    const angle = Math.atan2(dy, dx);
    const ring = 0.6 + 0.4 * Math.sin(angle * 7 + ex) * 0.2;
    const t = d;
    let c = mix(pupil, irisColor, smoothstep(0.2, 0.75, t) * ring);
    c = mix(c, [30, 25, 20, 255], smoothstep(0.75, 1, t) * 0.7);
    // catchlight
    const hlx = (dx + 0.35), hly = (dy + 0.35);
    if (hlx * hlx + hly * hly < 0.08) c = mix(c, [255, 255, 255, 255], 0.85);
    return c;
  });
  // pupil
  ellipse(p, ex, ey + 1, ir * 0.38, ir * 0.38, () => pupil);
  // upper lid
  for (let x = Math.floor(ex - w - 2); x <= Math.ceil(ex + w + 2); x++) {
    const dx = (x - ex) / w;
    if (Math.abs(dx) > 1.1) continue;
    const lidY = ey - h * Math.sqrt(Math.max(0, 1 - dx * dx)) - 1;
    for (let t = -2; t < 2; t++) {
      const yy = Math.round(lidY + t);
      const c = t < 0 ? mix(p.get(x, yy), lid, 0.8) : mix(p.get(x, yy), lid, 0.4);
      p.put(x, yy, c);
    }
  }
  // lower lid
  for (let x = Math.floor(ex - w - 1); x <= Math.ceil(ex + w + 1); x++) {
    const dx = (x - ex) / w;
    if (Math.abs(dx) > 1.05) continue;
    const lidY = ey + h * Math.sqrt(Math.max(0, 1 - dx * dx * 0.9));
    const yy = Math.round(lidY);
    p.put(x, yy, mix(p.get(x, yy), lid, 0.55));
  }
}

function drawBrow(p, x0, y0, x1, y1, x2, y2, color, thick) {
  const pts = [];
  for (let t = 0; t <= 1; t += 0.01) {
    const it = 1 - t;
    pts.push([it * it * x0 + 2 * it * t * x1 + t * t * x2, it * it * y0 + 2 * it * t * y1 + t * t * y2]);
  }
  for (const [x, y] of pts) {
    for (let dy = -thick; dy <= thick; dy++) {
      for (let dx = -thick; dx <= thick; dx++) {
        if (dx * dx + dy * dy <= thick * thick) {
          const yy = Math.round(y + dy), xx = Math.round(x + dx);
          const n = (hash2(xx, yy) - 0.5) * 0.15;
          p.put(xx, yy, mix(p.get(xx, yy), color, 0.7 + n));
        }
      }
    }
  }
}

function drawNose(p, nx, ny, dir, skin, skinLight, skinDark, skinDeep) {
  // bridge
  for (let y = ny - 30; y < ny + 8; y++) {
    const t = (y - (ny - 30)) / 38;
    const w = 4 + t * 5;
    const shift = dir * t * 6;
    for (let x = Math.floor(nx - w + shift); x <= Math.ceil(nx + w + shift); x++) {
      const dx = (x - (nx + shift)) / w;
      if (Math.abs(dx) > 1) continue;
      const light = 0.58 + (1 - Math.abs(dx)) * 0.12 + dx * 0.12 - t * 0.05;
      const c = shadeRamp(skin, skinLight, skinDark, clamp(light, 0, 1));
      p.blend(x, y, c, 0.55);
    }
  }
  // tip
  ellipse(p, nx + dir * 5, ny + 8, 9, 7, (x, y, dx, dy) => {
    const l = 0.6 - dy * 0.15 + dx * 0.08;
    return shadeRamp(skin, skinLight, skinDark, clamp(l, 0, 1));
  });
  // nostrils
  ellipse(p, nx - 4 + dir * 4, ny + 12, 4, 3, () => skinDeep);
  ellipse(p, nx + 7 + dir * 5, ny + 11, 4, 3, () => skinDeep);
  // nostril edge highlight
  p.put(Math.round(nx + 12 + dir * 5), ny + 9, mix(skinLight, skin, 0.5));
}

function drawMouth(p, mx, my, w, dir, lipDark, lipLight, skinDark) {
  // upper lip
  for (let x = -w; x <= w; x++) {
    const t = x / w;
    const curve = -Math.abs(t) * 4 - Math.cos(t * Math.PI) * 2 + (t > -0.1 && t < 0.3 ? -2 : 0);
    const yy = my + curve + dir * t * 1.5;
    const thick = 4 - Math.abs(t) * 1.5;
    for (let dy = 0; dy < thick; dy++) {
      const c = mix(lipDark, lipLight, 0.3 - dy * 0.05 - Math.abs(t) * 0.1);
      p.put(Math.round(mx + x), Math.round(yy + dy), c);
    }
  }
  // lower lip
  for (let x = -w; x <= w; x++) {
    const t = x / w;
    const curve = Math.sqrt(Math.max(0, 1 - t * t)) * 7;
    const yy = my + 1 + dir * t * 1.5;
    const thick = curve;
    for (let dy = 0; dy < thick; dy++) {
      const l = 0.55 - (dy / thick) * 0.25 + (1 - Math.abs(t)) * 0.15;
      const c = mix(lipDark, lipLight, clamp(l, 0, 1));
      p.put(Math.round(mx + x), Math.round(yy + dy), c);
    }
  }
  // mouth line shadow
  for (let x = -w + 2; x <= w - 2; x++) {
    const t = x / w;
    const yy = Math.round(my + 1 + dir * t * 1.5);
    p.blend(Math.round(mx + x), yy, skinDark, 0.25);
  }
}

function drawMan(canvas) {
  const p = makeCtx(canvas);
  const skin = hex('#c58f72');
  const skinLight = hex('#e0b59a');
  const skinDark = hex('#9a684d');
  const skinDeep = hex('#6f4633');
  const hair = hex('#3b2a22');
  const hairLight = hex('#5a4033');
  const hairDark = hex('#221712');
  const cloth = hex('#2f4a5a');
  const clothDark = hex('#1d303c');

  const cfg = { cx: 126, cy: 102, rx: 70, ry: 86, angle: 0.05, skin, skinLight, skinDark, skinDeep, bgTop: hex('#2a2520'), bgBot: hex('#171411'), cloth, clothDark };
  paintHead(p, cfg);
  const { cx, cy } = cfg;

  // stubble
  for (let y = cy - 10; y < cy + 90; y++) {
    for (let x = cx - 75; x < cx + 80; x++) {
      if (!headMask(x, y, cx, cy, 70, 86, 0.05)) continue;
      const n = headNormal(x, y, cx, cy, 70, 86, 0.05);
      if (n.ny > 0.15 && Math.abs(n.nx) < 0.85) {
        if (hash2(x * 3, y * 3) < 0.18) {
          p.blend(x, y, hairDark, 0.12 + (n.ny - 0.15) * 0.15);
        }
      }
    }
  }

  // cheeks blush/shade
  ellipse(p, cx - 28, cy + 18, 18, 12, (x, y, dx, dy) => {
    const d = dx * dx + dy * dy;
    if (d > 1) return null;
    p.blend(x, y, hex('#b56a55'), (1 - d) * 0.08);
    return null;
  });
  ellipse(p, cx + 36, cy + 18, 18, 12, (x, y, dx, dy) => {
    const d = dx * dx + dy * dy;
    if (d > 1) return null;
    p.blend(x, y, hex('#b56a55'), (1 - d) * 0.08);
    return null;
  });

  // eyebrows
  drawBrow(p, cx - 48, cy - 18, cx - 30, cy - 26, cx - 12, cy - 20, hair, 3);
  drawBrow(p, cx + 14, cy - 20, cx + 34, cy - 27, cx + 52, cy - 18, hair, 3);

  // eyes (angled: right eye slightly larger/more open)
  drawEye(p, cx - 28, cy - 2, 11, 6, hex('#5a7a52'), hex('#eef0e8'), skinDark, hex('#1a1815'));
  drawEye(p, cx + 32, cy - 2, 13, 6, hex('#5a7a52'), hex('#f2f3ec'), skinDark, hex('#1a1815'));

  // nose
  drawNose(p, cx + 4, cy + 22, 1, skin, skinLight, skinDark, skinDeep);

  // mouth
  drawMouth(p, cx + 6, cy + 48, 18, 1, hex('#8a4e45'), hex('#c07068'), skinDark);

  // laugh lines / subtle details
  for (let i = 0; i < 18; i++) {
    const t = i / 17;
    const x = Math.round(cx + 24 + t * 12);
    const y = Math.round(cy + 32 + t * 14);
    p.blend(x, y, skinDark, 0.15);
  }

  // hair - short styled
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const n = headNormal(x, y, cx, cy, 70, 86, 0.05);
      const inHead = headMask(x, y, cx, cy, 70, 86, 0.05);
      // hair cap area
      const hx = n.nx, hy = n.ny;
      const hairLine = -0.15 + Math.abs(hx) * 0.08 + Math.sin(hx * 6) * 0.02;
      if (inHead && hy < hairLine) {
        const tex = Math.sin((x + y * 0.3) * 0.8) * 0.5 + Math.sin(x * 0.5) * 0.5;
        const light = 0.45 + hx * 0.15 - hy * 0.2 + tex * 0.08;
        const c = shadeRamp(hair, hairLight, hairDark, clamp(light, 0, 1));
        p.put(x, y, c);
      }
      // side hair
      if (inHead && hy < 0.25 && Math.abs(hx) > 0.55) {
        const tex = Math.sin(y * 0.7) * 0.1;
        const light = 0.35 + hx * 0.1 + tex;
        p.put(x, y, shadeRamp(hair, hairLight, hairDark, clamp(light, 0, 1)));
      }
    }
  }
  // hair top volume
  ellipse(p, cx - 2, cy - 72, 58, 28, (x, y, dx, dy) => {
    if (dy > 0.6) return null;
    const tex = Math.sin(x * 0.7 + y * 0.2) * 0.08 + (hash2(x, y) - 0.5) * 0.04;
    const l = 0.48 + dx * 0.12 - dy * 0.25 + tex;
    return shadeRamp(hair, hairLight, hairDark, clamp(l, 0, 1));
  });
  // hair strands on forehead
  for (let i = -5; i <= 5; i++) {
    const sx = cx + i * 9;
    const sy = cy - 52 + Math.abs(i) * 2;
    for (let t = 0; t < 18; t++) {
      const x = Math.round(sx + Math.sin(t * 0.3 + i) * 2);
      const y = Math.round(sy + t);
      if (headMask(x, y, cx, cy, 70, 86, 0.05) && y < cy - 20) {
        p.blend(x, y, i % 2 === 0 ? hairDark : hair, 0.35);
      }
    }
  }

  p.ctx.putImageData(p.img, 0, 0);
}

function drawWoman(canvas) {
  const p = makeCtx(canvas);
  const skin = hex('#d6a78b');
  const skinLight = hex('#efc7ad');
  const skinDark = hex('#b07a60');
  const skinDeep = hex('#855542');
  const hair = hex('#2a1b18');
  const hairLight = hex('#4a322c');
  const hairDark = hex('#17100e');
  const cloth = hex('#6a3d4e');
  const clothDark = hex('#452633');

  const cfg = { cx: 126, cy: 100, rx: 66, ry: 84, angle: 0.06, skin, skinLight, skinDark, skinDeep, bgTop: hex('#262028'), bgBot: hex('#151218'), cloth, clothDark };
  paintHead(p, cfg);
  const { cx, cy } = cfg;

  // long hair back (behind shoulders)
  for (let y = 40; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const hx = (x - cx) / 105;
      const hy = (y - 60) / 170;
      const wave = Math.sin(y * 0.08 + x * 0.02) * 0.06;
      if (hx * hx + (hy + wave) * (hy + wave) < 1 && y > 30) {
        const edge = 1 - (hx * hx + (hy + wave) * (hy + wave));
        if (edge < 0.08) continue;
        const tex = Math.sin(y * 0.35 + Math.sin(x * 0.15) * 2) * 0.08 + (hash2(x, y) - 0.5) * 0.04;
        const light = 0.38 + hx * 0.12 - (y / H) * 0.15 + tex;
        const c = shadeRamp(hair, hairLight, hairDark, clamp(light, 0, 1));
        // don't overwrite face
        if (!headMask(x, y, cx, cy, 66, 84, 0.06) || y < cy - 30) {
          p.put(x, y, c);
        }
      }
    }
  }

  // redraw shoulders over hair bottom
  for (let y = 185; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dx = (x - 128) / 150;
      const dy = (y - 200) / 55;
      if (dx * dx * 0.8 + dy * dy < 1) {
        const t = clamp((y - 185) / 60, 0, 1);
        const base = mix(cloth, clothDark, t * 0.6);
        const shade = (x - 128) / 150 * 0.08;
        p.put(x, y, [clamp(base[0] - shade * 30, 0, 255), clamp(base[1] - shade * 30, 0, 255), clamp(base[2] - shade * 30, 0, 255), 255]);
      }
    }
  }

  // re-paint face over hair where needed
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!headMask(x, y, cx, cy, 66, 84, 0.06)) continue;
      const n = headNormal(x, y, cx, cy, 66, 84, 0.06);
      // keep hair on top/sides
      const hairLine = -0.22 + Math.abs(n.nx) * 0.05;
      if (n.ny < hairLine) continue;
      if (n.ny < 0.2 && Math.abs(n.nx) > 0.72) continue;
      let light = 0.54 - n.ny * 0.16 + n.nx * 0.14;
      const edge = 1 - (n.nx * n.nx + n.ny * n.ny);
      light += edge * 0.04;
      if (n.ny > 0.28) light -= (n.ny - 0.28) * 0.22;
      if (n.nx < -0.3) light -= (-n.nx - 0.3) * 0.25;
      light += (hash2(x, y) - 0.5) * 0.025;
      p.put(x, y, shadeRamp(skin, skinLight, skinDeep, clamp(light, 0, 1)));
    }
  }

  // lips/cheeks
  ellipse(p, cx - 24, cy + 16, 16, 10, (x, y, dx, dy) => {
    const d = dx * dx + dy * dy; if (d > 1) return null;
    p.blend(x, y, hex('#c96d6f'), (1 - d) * 0.07); return null;
  });
  ellipse(p, cx + 34, cy + 16, 16, 10, (x, y, dx, dy) => {
    const d = dx * dx + dy * dy; if (d > 1) return null;
    p.blend(x, y, hex('#c96d6f'), (1 - d) * 0.07); return null;
  });

  // brows
  drawBrow(p, cx - 44, cy - 20, cx - 28, cy - 26, cx - 10, cy - 22, hex('#2d1d19'), 2);
  drawBrow(p, cx + 14, cy - 22, cx + 32, cy - 27, cx + 50, cy - 20, hex('#2d1d19'), 2);

  // eyes
  drawEye(p, cx - 26, cy - 4, 12, 7, hex('#6a5840'), hex('#f4f2ec'), skinDark, hex('#181410'));
  drawEye(p, cx + 32, cy - 4, 14, 7, hex('#6a5840'), hex('#f7f5ef'), skinDark, hex('#181410'));
  // eyelashes
  for (let i = -12; i <= 12; i += 2) {
    const t = i / 12;
    const ex1 = cx - 26 + i, ey1 = cy - 4 - 7 * Math.sqrt(Math.max(0, 1 - t * t));
    p.blend(Math.round(ex1), Math.round(ey1 - 1), hairDark, 0.5);
    const ex2 = cx + 32 + i * 1.1, ey2 = cy - 4 - 7 * Math.sqrt(Math.max(0, 1 - t * t));
    p.blend(Math.round(ex2), Math.round(ey2 - 1), hairDark, 0.5);
  }

  drawNose(p, cx + 4, cy + 20, 1, skin, skinLight, skinDark, skinDeep);
  drawMouth(p, cx + 6, cy + 46, 16, 1, hex('#a05058'), hex('#d47a82'), skinDark);

  // hair front/top
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!headMask(x, y, cx, cy, 66, 84, 0.06)) continue;
      const n = headNormal(x, y, cx, cy, 66, 84, 0.06);
      const hairLine = -0.18 + Math.abs(n.nx) * 0.06 + Math.sin(n.nx * 5) * 0.015;
      if (n.ny < hairLine) {
        const tex = Math.sin((x + y * 0.5) * 0.6) * 0.07 + (hash2(x, y) - 0.5) * 0.04;
        const light = 0.42 + n.nx * 0.14 - n.ny * 0.18 + tex;
        p.put(x, y, shadeRamp(hair, hairLight, hairDark, clamp(light, 0, 1)));
      }
      if (n.ny < 0.3 && Math.abs(n.nx) > 0.62) {
        const tex = Math.sin(y * 0.5 + x * 0.1) * 0.08;
        p.put(x, y, shadeRamp(hair, hairLight, hairDark, clamp(0.35 + n.nx * 0.08 + tex, 0, 1)));
      }
    }
  }
  // hair volume top
  ellipse(p, cx - 2, cy - 70, 58, 30, (x, y, dx, dy) => {
    if (dy > 0.65) return null;
    const tex = Math.sin(x * 0.5 + y * 0.15) * 0.08;
    const l = 0.44 + dx * 0.12 - dy * 0.22 + tex;
    return shadeRamp(hair, hairLight, hairDark, clamp(l, 0, 1));
  });
  // hair strands falling at sides
  for (let side = -1; side <= 1; side += 2) {
    const baseX = cx + side * 58;
    for (let s = 0; s < 14; s++) {
      const sx = baseX + s * side * 2 + (hash2(s, side) - 0.5) * 4;
      for (let y = cy - 20; y < 210; y++) {
        const wave = Math.sin(y * 0.06 + s * 0.5) * 4;
        const xx = Math.round(sx + wave);
        if (xx < 0 || xx >= W) continue;
        if (headMask(xx, y, cx, cy, 66, 84, 0.06) && y < cy + 50) continue;
        const tex = Math.sin(y * 0.3) * 0.06;
        const l = 0.36 + side * 0.05 + tex + (hash2(xx, y) - 0.5) * 0.03;
        p.blend(xx, y, shadeRamp(hair, hairLight, hairDark, clamp(l, 0, 1)), 0.85);
      }
    }
  }

  p.ctx.putImageData(p.img, 0, 0);
}

function drawEinstein(canvas) {
  const p = makeCtx(canvas);
  const skin = hex('#d1b09a');
  const skinLight = hex('#ebd0be');
  const skinDark = hex('#a88672');
  const skinDeep = hex('#7a5e50');
  const hair = hex('#d8d2cb');
  const hairLight = hex('#f2eee8');
  const hairDark = hex('#9f9890');
  const cloth = hex('#5a4a3a');
  const clothDark = hex('#3a3026');

  const cfg = { cx: 126, cy: 106, rx: 68, ry: 84, angle: 0.05, skin, skinLight, skinDark, skinDeep, bgTop: hex('#23211d'), bgBot: hex('#141210'), cloth, clothDark };
  paintHead(p, cfg);
  const { cx, cy } = cfg;

  // wrinkles
  const wrinkle = (x0, y0, x1, y1, x2, y2, s) => {
    for (let t = 0; t <= 1; t += 0.008) {
      const it = 1 - t;
      const x = it * it * x0 + 2 * it * t * x1 + t * t * x2;
      const y = it * it * y0 + 2 * it * t * y1 + t * t * y2;
      p.blend(Math.round(x), Math.round(y), skinDeep, s);
      p.blend(Math.round(x), Math.round(y) + 1, skinLight, s * 0.3);
    }
  };
  wrinkle(cx - 40, cy - 38, cx - 10, cy - 42, cx + 20, cy - 38, 0.12);
  wrinkle(cx - 35, cy - 32, cx - 5, cy - 36, cx + 25, cy - 32, 0.08);
  wrinkle(cx - 30, cy + 28, cx - 18, cy + 36, cx - 10, cy + 44, 0.1); // nasolabial
  wrinkle(cx + 22, cy + 28, cx + 34, cy + 38, cx + 42, cy + 46, 0.1);
  // crow's feet
  wrinkle(cx - 46, cy - 6, cx - 52, cy - 10, cx - 56, cy - 8, 0.08);
  wrinkle(cx - 46, cy - 2, cx - 54, cy - 2, cx - 58, cy, 0.07);
  wrinkle(cx + 52, cy - 6, cx + 58, cy - 10, cx + 62, cy - 8, 0.08);

  // brows bushy white
  drawBrow(p, cx - 50, cy - 18, cx - 30, cy - 28, cx - 10, cy - 20, hair, 4);
  drawBrow(p, cx + 14, cy - 20, cx + 34, cy - 29, cx + 54, cy - 18, hair, 4);
  // brow texture
  for (let i = 0; i < 60; i++) {
    const bx = cx - 50 + Math.random() * 40;
    const by = cy - 28 + Math.random() * 12;
    p.blend(Math.round(bx), Math.round(by), hairDark, 0.2);
    const bx2 = cx + 14 + Math.random() * 40;
    p.blend(Math.round(bx2), Math.round(by), hairDark, 0.2);
  }

  // eyes - tired, deep set
  drawEye(p, cx - 28, cy - 2, 11, 5, hex('#6b6550'), hex('#ece9e0'), skinDark, hex('#1a1815'));
  drawEye(p, cx + 32, cy - 2, 12, 5, hex('#6b6550'), hex('#efede4'), skinDark, hex('#1a1815'));
  // under eye bags
  for (let x = -14; x <= 14; x++) {
    const t = x / 14;
    const yy = cy + 6 + Math.abs(t) * 2;
    p.blend(Math.round(cx - 28 + x), Math.round(yy), skinDark, 0.12);
    p.blend(Math.round(cx + 32 + x), Math.round(yy), skinDark, 0.12);
  }

  drawNose(p, cx + 4, cy + 22, 1, skin, skinLight, skinDark, skinDeep);
  // nose slightly larger/older
  ellipse(p, cx + 5 + 4, cy + 32, 10, 8, (x, y, dx, dy) => {
    const l = 0.58 - dy * 0.12 + dx * 0.05;
    return shadeRamp(skin, skinLight, skinDark, clamp(l, 0, 1));
  });

  // mustache - big bushy
  for (let y = cy + 34; y < cy + 56; y++) {
    for (let x = cx - 40; x < cx + 52; x++) {
      const dx = (x - (cx + 5)) / 38;
      const dy = (y - (cy + 44)) / 10;
      const wave = Math.sin(x * 0.3) * 0.2;
      if (dx * dx + (dy + wave) * (dy + wave) < 1) {
        const tex = Math.sin(x * 0.8 + y * 0.2) * 0.1 + (hash2(x, y) - 0.5) * 0.08;
        const l = 0.55 + dx * 0.08 - Math.abs(dy) * 0.2 + tex;
        p.put(x, y, shadeRamp(hair, hairLight, hairDark, clamp(l, 0, 1)));
      }
    }
  }
  // mustache texture strands
  for (let i = 0; i < 80; i++) {
    const mx = cx - 30 + Math.random() * 70;
    const my = cy + 38 + Math.random() * 14;
    const a = (Math.random() - 0.5) * 0.5 + (mx < cx ? -0.3 : 0.3);
    for (let t = 0; t < 6; t++) {
      p.blend(Math.round(mx + Math.cos(a) * t), Math.round(my + Math.sin(a) * t), hairDark, 0.15);
    }
  }

  // mouth under mustache (subtle)
  drawMouth(p, cx + 6, cy + 52, 14, 1, hex('#9a6860'), hex('#c08880'), skinDark);

  // wild hair
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!headMask(x, y, cx, cy, 68, 84, 0.05)) continue;
      const n = headNormal(x, y, cx, cy, 68, 84, 0.05);
      const hairLine = -0.05 + Math.abs(n.nx) * 0.12;
      if (n.ny < hairLine) {
        const tex = Math.sin(x * 0.4 + y * 0.3) * 0.1 + (hash2(x, y) - 0.5) * 0.06;
        const l = 0.6 + n.nx * 0.1 - n.ny * 0.1 + tex;
        p.put(x, y, shadeRamp(hair, hairLight, hairDark, clamp(l, 0, 1)));
      }
      if (n.ny < 0.35 && Math.abs(n.nx) > 0.6) {
        const tex = Math.sin(y * 0.5) * 0.1;
        p.put(x, y, shadeRamp(hair, hairLight, hairDark, clamp(0.5 + tex, 0, 1)));
      }
    }
  }
  // wild hair bursts around head
  const bursts = [
    [-62,-60,28,22], [-40,-78,30,24], [-10,-82,32,24], [25,-78,30,22], [55,-65,26,20],
    [-72,-30,22,18], [68,-35,22,18], [-75,-5,18,16], [72,-10,18,16],
    [-68,15,16,14], [70,10,16,14]
  ];
  for (const [bx, by, brx, bry] of bursts) {
    ellipse(p, cx + bx, cy + by, brx, bry, (x, y, dx, dy) => {
      const d = dx * dx + dy * dy;
      if (d > 1) return null;
      const tex = Math.sin(x * 0.5 + y * 0.4) * 0.12 + (hash2(x, y) - 0.5) * 0.08;
      const l = 0.62 + dx * 0.08 - dy * 0.1 + tex;
      const c = shadeRamp(hair, hairLight, hairDark, clamp(l, 0, 1));
      // fade edge
      return c;
    });
  }
  // stray hair strands
  for (let i = 0; i < 120; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 60 + Math.random() * 30;
    const sx = cx + Math.cos(a) * r * 0.9;
    const sy = cy - 20 + Math.sin(a) * r * 0.7;
    if (sy > cy + 30) continue;
    const len = 8 + Math.random() * 18;
    const aa = a + (Math.random() - 0.5) * 0.5;
    for (let t = 0; t < len; t++) {
      const xx = Math.round(sx + Math.cos(aa) * t);
      const yy = Math.round(sy + Math.sin(aa) * t);
      if (xx < 0 || xx >= W || yy < 0 || yy >= H) continue;
      if (headMask(xx, yy, cx, cy, 66, 82, 0.05) && yy > cy - 30) continue;
      p.blend(xx, yy, hash2(i, t) > 0.5 ? hairLight : hair, 0.5);
    }
  }

  p.ctx.putImageData(p.img, 0, 0);
}

export function renderPortraits() {
  const man = document.getElementById('portrait-man');
  const woman = document.getElementById('portrait-woman');
  const einstein = document.getElementById('portrait-einstein');
  if (man) drawMan(man);
  if (woman) drawWoman(woman);
  if (einstein) drawEinstein(einstein);
}
