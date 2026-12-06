import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { W, H } from '../src/engine.js';
import { portraits } from '../src/portraits.js';

const root = fileURLToPath(new URL('..', import.meta.url));

const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function encodePNG(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    Buffer.from(rgba.buffer, rgba.byteOffset + y * stride, stride).copy(raw, y * (stride + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const outDir = join(root, 'preview');
mkdirSync(outDir, { recursive: true });
function upscale(rgba, factor) {
  const w = W * factor;
  const h = H * factor;
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const src = (Math.floor(y / factor) * W + Math.floor(x / factor)) * 4;
      const dst = (y * w + x) * 4;
      out[dst] = rgba[src];
      out[dst + 1] = rgba[src + 1];
      out[dst + 2] = rgba[src + 2];
      out[dst + 3] = 255;
    }
  }
  return { rgba: out, w, h };
}

function crop(rgba, x0, y0, w, h, factor) {
  const out = new Uint8ClampedArray(w * factor * h * factor * 4);
  for (let y = 0; y < h * factor; y++) {
    for (let x = 0; x < w * factor; x++) {
      const src = ((y0 + Math.floor(y / factor)) * W + (x0 + Math.floor(x / factor))) * 4;
      const dst = (y * w * factor + x) * 4;
      out[dst] = rgba[src];
      out[dst + 1] = rgba[src + 1];
      out[dst + 2] = rgba[src + 2];
      out[dst + 3] = 255;
    }
  }
  return { rgba: out, w: w * factor, h: h * factor };
}

for (const portrait of portraits) {
  const rgba = portrait.render();
  const file = join(outDir, `${portrait.id}.png`);
  writeFileSync(file, encodePNG(W, H, rgba));
  const big = upscale(rgba, 3);
  writeFileSync(join(outDir, `${portrait.id}@3x.png`), encodePNG(big.w, big.h, big.rgba));
  const regions = {
    augen: [60, 75, 130, 60],
    mund: [85, 118, 95, 70],
    haare: [40, 10, 180, 90],
  };
  for (const [name, [x0, y0, w, h]] of Object.entries(regions)) {
    const c = crop(rgba, x0, y0, w, h, 5);
    writeFileSync(join(outDir, `${portrait.id}-${name}@5x.png`), encodePNG(c.w, c.h, c.rgba));
  }
  const colors = new Set();
  for (let i = 0; i < rgba.length; i += 4) colors.add((rgba[i] << 16) | (rgba[i + 1] << 8) | rgba[i + 2]);
  console.log(`${portrait.id}: ${colors.size} Farben → ${file}`);
}

// Kontaktbogen aller Porträts nebeneinander.
const sheetGap = 12;
const sheetW = portraits.length * W + (portraits.length - 1) * sheetGap;
const sheet = new Uint8ClampedArray(sheetW * H * 4);
sheet.fill(255);
portraits.forEach((portrait, index) => {
  const rgba = portrait.render();
  const offset = index * (W + sheetGap);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const src = (y * W + x) * 4;
      const dst = (y * sheetW + offset + x) * 4;
      sheet[dst] = rgba[src];
      sheet[dst + 1] = rgba[src + 1];
      sheet[dst + 2] = rgba[src + 2];
      sheet[dst + 3] = 255;
    }
  }
});
const sheetBig = upscale(sheet, 2);
writeFileSync(join(outDir, 'kontaktbogen@2x.png'), encodePNG(sheetBig.w, sheetBig.h, sheetBig.rgba));
