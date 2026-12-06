// Prozedurale Pixel-Art. Alle Texturen werden beim Start im Browser gezeichnet.
import { T } from './tiles.js';
import { hash2, mulberry32 } from './util.js';

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function px(g, x, y, color, w = 1, h = 1) {
  g.fillStyle = color;
  g.fillRect(Math.round(x), Math.round(y), w, h);
}

function pixelCircle(g, cx, cy, r, color) {
  g.fillStyle = color;
  for (let y = -r; y <= r; y++) {
    const span = Math.floor(Math.sqrt(Math.max(0, r * r - y * y)));
    g.fillRect(Math.round(cx - span), Math.round(cy + y), span * 2 + 1, 1);
  }
}

function pixelEllipse(g, cx, cy, rx, ry, color) {
  g.fillStyle = color;
  for (let y = -ry; y <= ry; y++) {
    const span = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))));
    g.fillRect(Math.round(cx - span), Math.round(cy + y), span * 2 + 1, 1);
  }
}

// ---------------------------------------------------------------- Tiles
function makeTile(id, variant) {
  const c = makeCanvas(16, 16);
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  const rand = mulberry32(1000 + id * 97 + variant * 31);
  paintTile(g, id, rand, variant);
  return c;
}

function paintTile(g, id, rand, variant) {
  switch (id) {
    case T.DIRT:
    case T.GRASS: {
      // Erde
      px(g, 0, 0, '#6f4527', 16, 16);
      for (let i = 0; i < 42; i++) {
        const x = Math.floor(rand() * 16);
        const y = Math.floor(rand() * 16);
        const r = rand();
        px(g, x, y, r > 0.66 ? '#8a5733' : r > 0.33 ? '#5b3720' : '#7a4b2b', rand() > 0.8 ? 2 : 1, 1);
      }
      // kleine Steinchen
      for (let i = 0; i < 3; i++) {
        const x = 2 + Math.floor(rand() * 12);
        const y = 4 + Math.floor(rand() * 10);
        px(g, x, y, '#9a8a74', 2, 1);
        px(g, x, y + 1, '#4a3524', 2, 1);
      }
      if (id === T.GRASS) {
        // Grasdecke
        for (let x = 0; x < 16; x++) {
          const d = 3 + Math.floor(rand() * 3);
          for (let y = 0; y < d; y++) {
            const yy = y;
            const col = yy === 0 ? '#79a848' : yy < 2 ? '#5f9138' : '#4c7a2e';
            px(g, x, yy, col);
          }
          if (rand() > 0.55) px(g, x, d, '#4c7a2e');
        }
        // Halme
        for (let i = 0; i < 4; i++) {
          const x = Math.floor(rand() * 16);
          const h = 1 + Math.floor(rand() * 3);
          px(g, x, 1 - h, '#6fa044', 1, h);
        }
      }
      // untere Kante
      for (let x = 0; x < 16; x++) if (rand() > 0.5) px(g, x, 15, '#4f321e');
      break;
    }
    case T.STONE: {
      px(g, 0, 0, '#767681', 16, 16);
      for (let i = 0; i < 38; i++) {
        const x = Math.floor(rand() * 16);
        const y = Math.floor(rand() * 16);
        px(g, x, y, rand() > 0.5 ? '#8a8a95' : '#61616c', rand() > 0.7 ? 2 : 1, 1);
      }
      // Risse
      let x = 2 + Math.floor(rand() * 10);
      let y = 1 + Math.floor(rand() * 6);
      for (let i = 0; i < 7; i++) {
        px(g, x, y, '#52525c');
        y += 1;
        if (rand() > 0.5) x += rand() > 0.5 ? 1 : -1;
        x = Math.max(0, Math.min(15, x));
      }
      for (let i = 0; i < 16; i++) px(g, i, 15, '#5a5a64');
      break;
    }
    case T.WOOD: {
      px(g, 0, 0, '#7a4f27', 16, 16);
      for (let x = 0; x < 16; x++) {
        if (x % 4 === 0) px(g, x, 0, '#5e3a1a', 1, 16);
        else if (x % 4 === 2) px(g, x, 0, '#916237', 1, 16);
      }
      for (let i = 0; i < 12; i++) {
        const x = Math.floor(rand() * 16);
        const y = Math.floor(rand() * 16);
        px(g, x, y, '#5a3618', 1, 1 + Math.floor(rand() * 3));
      }
      // Astknoten
      if (variant === 0) {
        pixelEllipse(g, 8, 7, 2, 3, '#4e2f15');
        pixelEllipse(g, 8, 7, 1, 2, '#8a5a2c');
      }
      break;
    }
    case T.LEAVES: {
      // transparent, Blattwerk
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const v = hash2(x + variant * 17, y, 4321);
          if (v > 0.28) {
            const edge = x === 0 || y === 0 || x === 15 || y === 15;
            const col = edge ? '#2c5a29' : v > 0.7 ? '#5a9c48' : v > 0.5 ? '#3f7d38' : '#356a30';
            px(g, x, y, col);
          }
        }
      }
      // Lücken
      for (let i = 0; i < 5; i++) {
        px(g, Math.floor(rand() * 16), Math.floor(rand() * 16), 'rgba(0,0,0,0)');
      }
      break;
    }
    case T.SAND: {
      px(g, 0, 0, '#d8c17b', 16, 16);
      for (let i = 0; i < 34; i++) {
        const x = Math.floor(rand() * 16);
        const y = Math.floor(rand() * 16);
        px(g, x, y, rand() > 0.5 ? '#c3a962' : '#eeda9a', 1, 1);
      }
      for (let i = 0; i < 16; i++) if (rand() > 0.6) px(g, i, 15, '#b99e58');
      break;
    }
    case T.PLANKS: {
      px(g, 0, 0, '#a8753c', 16, 16);
      for (let row = 0; row < 4; row++) {
        const y = row * 4;
        px(g, 0, y, '#c08a4a', 16, 1);
        px(g, 0, y + 3, '#7a4f26', 16, 1);
        // Fuge versetzt
        const jx = (row % 2) * 7 + 2;
        px(g, jx, y + 1, '#7a4f26', 1, 2);
        px(g, jx + 1, y + 1, '#c08a4a', 1, 1);
        if (rand() > 0.6) px(g, (jx + 5) % 16, y + 2, '#6a4420');
      }
      for (let i = 0; i < 6; i++) px(g, Math.floor(rand() * 16), Math.floor(rand() * 16), '#8a5c2c');
      break;
    }
    case T.GLASS: {
      g.fillStyle = 'rgba(150,215,230,0.34)';
      g.fillRect(0, 0, 16, 16);
      px(g, 0, 0, '#7fb8c8', 16, 1);
      px(g, 0, 15, '#7fb8c8', 16, 1);
      px(g, 0, 0, '#7fb8c8', 1, 16);
      px(g, 15, 0, '#7fb8c8', 1, 16);
      px(g, 3, 3, 'rgba(255,255,255,0.75)', 5, 1);
      px(g, 3, 4, 'rgba(255,255,255,0.5)', 2, 1);
      px(g, 10, 9, 'rgba(255,255,255,0.5)', 3, 1);
      px(g, 4, 11, 'rgba(255,255,255,0.35)', 1, 2);
      break;
    }
    case T.TORCH: {
      // Stiel
      px(g, 7, 8, '#6a4422', 2, 8);
      px(g, 8, 8, '#8a5c2c', 1, 8);
      px(g, 6, 14, '#4a2f16', 4, 2);
      // Flamme
      px(g, 7, 4, '#ffdd7a', 2, 5);
      px(g, 6, 6, '#ffb35c', 1, 3);
      px(g, 9, 5, '#ff9a3a', 1, 4);
      px(g, 7, 2, '#fff2c0', 2, 3);
      px(g, 6, 3, '#ffcf6a', 1, 2);
      px(g, 9, 3, '#ffcf6a', 1, 2);
      px(g, 8, 1, 'rgba(255,240,180,0.65)', 1, 1);
      break;
    }
    case T.COPPER:
    case T.IRON:
    case T.GOLD:
    case T.CRYSTAL: {
      paintTile(g, T.STONE, mulberry32(1000 + T.STONE * 97 + variant * 31), variant);
      const oreColors =
        id === T.COPPER
          ? ['#b96a3a', '#e09a62', '#8a4526']
          : id === T.IRON
            ? ['#a8a29c', '#d8d2c8', '#77716c']
            : id === T.GOLD
              ? ['#d8ae35', '#ffe38a', '#a87c1e']
              : ['#5ac8c0', '#a8fff8', '#2f8a86'];
      const clusters = 3 + Math.floor(rand() * 2);
      for (let i = 0; i < clusters; i++) {
        const cx = 2 + rand() * 12;
        const cy = 2 + rand() * 12;
        const r = 1 + rand() * 1.6;
        pixelCircle(g, Math.round(cx), Math.round(cy), Math.round(r), oreColors[2]);
        pixelCircle(g, Math.round(cx), Math.round(cy), Math.max(0, Math.round(r) - 1), oreColors[0]);
        px(g, Math.round(cx - 1), Math.round(cy - 1), oreColors[1], 2, 1);
      }
      break;
    }
    case T.BRICK: {
      px(g, 0, 0, '#6e3c32', 16, 16);
      for (let row = 0; row < 4; row++) {
        const y = row * 4;
        const off = row % 2 === 0 ? 0 : -4;
        for (let bx = off; bx < 16; bx += 8) {
          px(g, bx + 1, y + 1, '#a85a48', 6, 3);
          px(g, bx + 1, y + 1, '#c0705a', 6, 1);
          px(g, bx + 2, y + 2, '#94493a', 4, 1);
        }
      }
      break;
    }
    case T.SNOW: {
      px(g, 0, 0, '#e8eef5', 16, 16);
      for (let i = 0; i < 30; i++) {
        const x = Math.floor(rand() * 16);
        const y = Math.floor(rand() * 16);
        px(g, x, y, rand() > 0.55 ? '#cdd8e8' : '#ffffff', 1, 1);
      }
      for (let i = 0; i < 16; i++) if (rand() > 0.7) px(g, i, 15, '#bcc8da');
      break;
    }
    case T.CACTUS: {
      px(g, 0, 0, '#3f7a3a', 16, 16);
      px(g, 3, 0, '#5a9c4e', 1, 16);
      px(g, 11, 0, '#2f5f2c', 1, 16);
      px(g, 0, 0, '#2f5f2c', 1, 16);
      px(g, 15, 0, '#2f5f2c', 1, 16);
      for (let i = 0; i < 7; i++) {
        const y = 1 + Math.floor(rand() * 14);
        px(g, 6, y, '#e8e8d0', 1, 1);
        px(g, 9, y + 1, '#e8e8d0', 1, 1);
      }
      break;
    }
    case T.ALTAR: {
      px(g, 0, 0, '#2e2440', 16, 16);
      for (let i = 0; i < 24; i++) {
        const x = Math.floor(rand() * 16);
        const y = Math.floor(rand() * 16);
        px(g, x, y, rand() > 0.5 ? '#4a3a68' : '#241b33', 1, 1);
      }
      px(g, 0, 0, '#6a4a9a', 16, 1);
      // Edelstein
      px(g, 6, 5, '#b06aff', 4, 6);
      px(g, 5, 7, '#b06aff', 6, 3);
      px(g, 7, 6, '#e8c8ff', 2, 2);
      px(g, 6, 11, '#5a2a8a', 4, 1);
      break;
    }
    case T.DEEPSTONE: {
      px(g, 0, 0, '#3d3247', 16, 16);
      for (let i = 0; i < 36; i++) {
        const x = Math.floor(rand() * 16);
        const y = Math.floor(rand() * 16);
        px(g, x, y, rand() > 0.6 ? '#524260' : rand() > 0.3 ? '#2c2335' : '#6a4a7a', 1, 1);
      }
      if (variant === 0) {
        px(g, 4, 5, '#7e5a9a', 1, 3);
        px(g, 5, 7, '#5a3a72', 1, 2);
      }
      break;
    }
    case T.HELLSTONE: {
      px(g, 0, 0, '#4a1f1a', 16, 16);
      for (let i = 0; i < 30; i++) {
        const x = Math.floor(rand() * 16);
        const y = Math.floor(rand() * 16);
        px(g, x, y, rand() > 0.5 ? '#6e2a20' : '#31120f', 1, 1);
      }
      // glühende Risse
      let x = 2 + Math.floor(rand() * 8);
      let y = 2;
      for (let i = 0; i < 10; i++) {
        px(g, x, y, i % 3 === 0 ? '#ffb35c' : '#ff6a3a');
        y += 1;
        if (rand() > 0.5) x = Math.max(1, Math.min(14, x + (rand() > 0.5 ? 1 : -1)));
      }
      break;
    }
    default: {
      px(g, 0, 0, '#888888', 16, 16);
    }
  }
}

// ---------------------------------------------------------------- Wände
function makeWall(id, variant) {
  const c = makeCanvas(16, 16);
  const g = c.getContext('2d');
  const rand = mulberry32(5000 + id * 53 + variant * 17);
  const palettes = {
    [T.DIRT]: ['#3a2416', '#4a2f1c', '#2a1a10'],
    [T.STONE]: ['#34343c', '#42424c', '#25252c'],
    [T.DEEPSTONE]: ['#221a2a', '#2e2438', '#170f1d'],
    [T.WOOD]: ['#3a2614', '#4a321c', '#2a1a0e'],
    [T.PLANKS]: ['#4a3018', '#5c3c1e', '#35210f'],
  };
  const [base, light, dark] = palettes[id] || ['#333333', '#444444', '#222222'];
  px(g, 0, 0, base, 16, 16);
  for (let i = 0; i < 40; i++) {
    const x = Math.floor(rand() * 16);
    const y = Math.floor(rand() * 16);
    px(g, x, y, rand() > 0.55 ? light : dark, rand() > 0.8 ? 2 : 1, 1);
  }
  // Mauerfugen andeuten
  for (let y = 0; y < 16; y += 8) {
    px(g, 0, y, dark, 16, 1);
    const off = (y / 8) % 2 === 0 ? 0 : 8;
    for (let x = off; x < 16; x += 16) px(g, x, y, dark, 1, 8);
  }
  return c;
}

// ---------------------------------------------------------------- Item-Icons
function makeItemIcon(id, tileTextures) {
  const c = makeCanvas(16, 16);
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  const rand = mulberry32(9000 + id.length * 31 + id.charCodeAt(0) * 7);

  if (id === 'torch') {
    g.drawImage(tileTextures[T.TORCH][0], 0, 0);
    return c;
  }
  const blockTiles = {
    dirt: T.DIRT,
    stone: T.STONE,
    wood: T.WOOD,
    sand: T.SAND,
    planks: T.PLANKS,
    glass: T.GLASS,
    brick: T.BRICK,
    snow: T.SNOW,
    cactus: T.CACTUS,
    deepstone: T.DEEPSTONE,
    hellstone: T.HELLSTONE,
  };
  if (blockTiles[id] !== undefined) {
    g.drawImage(tileTextures[blockTiles[id]][1], 0, 0);
    return c;
  }

  const metal = {
    copper: ['#c47a4a', '#e8a06a', '#8a4526'],
    iron: ['#c8c2ba', '#e8e2da', '#8a847e'],
    gold: ['#e8c14a', '#ffe89a', '#a87c1e'],
    crystal: ['#7ee8e0', '#c8fff8', '#3a9a94'],
    watcher: ['#b06aff', '#e0c0ff', '#6a2aa8'],
  };

  if (id.startsWith('pickaxe_')) {
    const m = metal[id.split('_')[1]];
    // Stiel
    for (let i = 0; i < 8; i++) {
      px(g, 4 + i, 13 - i, '#7a4f27', 2, 2);
      px(g, 5 + i, 13 - i, '#a8753c', 1, 1);
    }
    // Kopf
    const arc = [
      [2, 6],
      [3, 5],
      [4, 4],
      [5, 3],
      [6, 2],
      [7, 2],
      [8, 2],
      [9, 3],
      [10, 4],
      [11, 5],
      [12, 6],
    ];
    for (const [x, y] of arc) px(g, x, y, m[2], 2, 2);
    for (const [x, y] of arc.slice(1, -1)) px(g, x, y, m[0], 1, 1);
    px(g, 3, 6, m[1], 2, 1);
    px(g, 11, 6, m[1], 2, 1);
    return c;
  }

  if (id.startsWith('axe_')) {
    const m = metal[id.split('_')[1]];
    for (let i = 0; i < 9; i++) {
      px(g, 5 + i, 13 - i, '#7a4f27', 2, 2);
      px(g, 6 + i, 13 - i, '#a8753c', 1, 1);
    }
    px(g, 2, 3, m[2], 5, 6);
    px(g, 3, 3, m[0], 4, 5);
    px(g, 2, 8, m[2], 6, 2);
    px(g, 3, 4, m[1], 2, 2);
    px(g, 6, 5, '#7a4f27', 2, 2);
    return c;
  }

  if (id.startsWith('sword_')) {
    const m = metal[id.split('_')[1]] || metal.copper;
    // Klinge diagonal
    for (let i = 0; i < 9; i++) {
      px(g, 5 + i, 10 - i, m[2], 2, 2);
      px(g, 5 + i, 10 - i, m[0], 1, 1);
    }
    px(g, 13, 1, m[1], 1, 2);
    px(g, 12, 2, m[1], 1, 1);
    // Parierstange
    px(g, 3, 10, '#8a6a30', 4, 2);
    px(g, 5, 8, '#c8a050', 2, 2);
    // Griff
    px(g, 3, 12, '#5a3a1a', 2, 2);
    px(g, 2, 13, '#8a6a30', 2, 2);
    return c;
  }

  if (id === 'gel') {
    pixelEllipse(g, 8, 9, 5, 4, '#4e9a42');
    pixelEllipse(g, 8, 8, 4, 3, '#7ed06a');
    px(g, 6, 6, '#c8f0b8', 2, 2);
    px(g, 5, 11, '#3a7a32', 6, 1);
    return c;
  }

  if (id.endsWith('_ore') || id === 'crystal') {
    const kind = id.split('_')[0];
    const cols =
      kind === 'copper'
        ? ['#8a4526', '#c47a4a', '#e8a06a']
        : kind === 'iron'
          ? ['#77716c', '#b8b0a8', '#e0dad2']
          : kind === 'gold'
            ? ['#a87c1e', '#e8c14a', '#ffe89a']
            : ['#2f8a86', '#7ee8e0', '#c8fff8'];
    pixelEllipse(g, 8, 10, 6, 4, cols[0]);
    pixelEllipse(g, 8, 9, 5, 3, cols[1]);
    px(g, 5, 7, cols[2], 3, 2);
    px(g, 10, 10, cols[2], 2, 1);
    if (id === 'crystal') {
      px(g, 7, 2, cols[1], 2, 5);
      px(g, 6, 5, cols[0], 4, 2);
      px(g, 8, 1, cols[2], 1, 2);
    }
    return c;
  }

  if (id === 'watcher_heart') {
    // großes Auge
    pixelEllipse(g, 8, 8, 7, 5, '#3a2a4a');
    pixelEllipse(g, 8, 8, 6, 4, '#e8e0f0');
    pixelEllipse(g, 8, 8, 3, 3, '#8a3aaa');
    pixelEllipse(g, 8, 8, 2, 2, '#2a102a');
    px(g, 6, 6, '#ffffff', 2, 1);
    return c;
  }

  // Fallback: farbiger Klumpen
  px(g, 4, 6, '#999999', 8, 6);
  px(g, 6, 4, '#bbbbbb', 4, 4);
  return c;
}

// ---------------------------------------------------------------- Mobs / UI
function makeSlimeFrame(frame) {
  const c = makeCanvas(22, 18);
  const g = c.getContext('2d');
  const squash = [0, 2, 1][frame]; // breiter / höher
  const w = 9 + squash;
  const h = 7 - squash;
  pixelEllipse(g, 11, 16 - h, w, h, '#1e4a1a');
  pixelEllipse(g, 11, 16 - h, w - 1, h - 1, '#5aa84a');
  pixelEllipse(g, 11, 15 - h, w - 2, h - 2, '#7ed06a');
  px(g, 8, 6, '#d8f8c8', 3, 2);
  // Augen
  px(g, 8, 11, '#1a2a16', 2, 3);
  px(g, 13, 11, '#1a2a16', 2, 3);
  px(g, 8, 11, '#ffffff', 1, 1);
  px(g, 13, 11, '#ffffff', 1, 1);
  // Mund
  px(g, 10, 15, '#2a4a22', 3, 1);
  return c;
}

function makeBatFrame(frame) {
  const c = makeCanvas(20, 14);
  const g = c.getContext('2d');
  const up = frame === 0;
  // Flügel
  g.fillStyle = '#3a2a44';
  if (up) {
    g.fillRect(1, 2, 6, 3);
    g.fillRect(2, 1, 3, 2);
    g.fillRect(13, 2, 6, 3);
    g.fillRect(15, 1, 3, 2);
  } else {
    g.fillRect(1, 6, 6, 3);
    g.fillRect(0, 8, 4, 2);
    g.fillRect(13, 6, 6, 3);
    g.fillRect(16, 8, 4, 2);
  }
  // Körper
  pixelEllipse(g, 10, 7, 3, 4, '#4a3458');
  pixelEllipse(g, 10, 6, 2, 3, '#6a4a7a');
  // Ohren
  px(g, 7, 2, '#4a3458', 2, 3);
  px(g, 12, 2, '#4a3458', 2, 3);
  // Augen
  px(g, 8, 6, '#ff5c5c', 1, 1);
  px(g, 11, 6, '#ff5c5c', 1, 1);
  return c;
}

function makeDemonEyeFrame(frame) {
  const c = makeCanvas(22, 16);
  const g = c.getContext('2d');
  // Flügel
  g.fillStyle = '#4a2a3a';
  if (frame === 0) {
    g.fillRect(1, 7, 5, 3);
    g.fillRect(16, 7, 5, 3);
  } else {
    g.fillRect(2, 5, 5, 2);
    g.fillRect(15, 5, 5, 2);
    g.fillRect(1, 10, 4, 2);
    g.fillRect(17, 10, 4, 2);
  }
  pixelEllipse(g, 11, 8, 6, 5, '#6a1a2a');
  pixelEllipse(g, 11, 8, 5, 4, '#e8e0e0');
  pixelEllipse(g, 11, 8, 3, 3, '#a83a4a');
  pixelEllipse(g, 11, 8, 2, 2, '#1a0a0a');
  px(g, 9, 6, '#ffffff', 2, 1);
  // Äderchen
  px(g, 5, 7, '#c05a5a', 2, 1);
  px(g, 15, 9, '#c05a5a', 2, 1);
  return c;
}

function makeBossEye() {
  const size = 72;
  const c = makeCanvas(size, size);
  const g = c.getContext('2d');
  const cx = 36;
  const cy = 36;
  // Augapfel
  pixelEllipse(g, cx, cy, 31, 27, '#1a0a1a');
  pixelEllipse(g, cx, cy, 29, 25, '#d8c8d8');
  pixelEllipse(g, cx, cy, 27, 23, '#f0e8f0');
  // Schattierung
  pixelEllipse(g, cx, cy + 6, 25, 16, '#e0d0e0');
  px(g, 16, 16, '#ffffff', 10, 5);
  // Äderchen
  const rand = mulberry32(777);
  for (let i = 0; i < 22; i++) {
    let x = cx + (rand() - 0.5) * 44;
    let y = cy + (rand() - 0.5) * 40;
    const len = 3 + Math.floor(rand() * 6);
    for (let j = 0; j < len; j++) {
      px(g, Math.round(x), Math.round(y), '#b85a6a');
      x += rand() > 0.5 ? 1 : -1;
      y += rand() > 0.5 ? 1 : -1;
    }
  }
  // Iris
  pixelCircle(g, cx, cy, 14, '#4a0a2a');
  pixelCircle(g, cx, cy, 12, '#8a1a4a');
  pixelCircle(g, cx, cy, 10, '#c03a6a');
  pixelCircle(g, cx, cy, 7, '#5a0a2a');
  // Lider
  g.fillStyle = 'rgba(40,10,30,0.45)';
  g.fillRect(6, 8, 60, 5);
  g.fillRect(6, 60, 60, 4);
  return c;
}

function makePupil() {
  const c = makeCanvas(18, 18);
  const g = c.getContext('2d');
  pixelCircle(g, 9, 9, 8, '#1a0510');
  pixelCircle(g, 9, 9, 7, '#2a0a1a');
  px(g, 6, 5, '#c05a7a', 3, 2);
  px(g, 11, 11, '#5a1a2a', 2, 2);
  return c;
}

function makeHeart(fill) {
  // fill: 0 leer, 0.5 halb, 1 voll
  const c = makeCanvas(11, 10);
  const g = c.getContext('2d');
  const shape = [
    [2, 0, 3],
    [6, 0, 3],
    [1, 1, 9],
    [1, 2, 9],
    [1, 3, 9],
    [2, 4, 7],
    [3, 5, 5],
    [4, 6, 3],
    [5, 7, 1],
  ];
  for (const [x, y, w] of shape) {
    px(g, x - 1, y, '#3a0a12', w + 2, 1);
    px(g, x, y, '#5a1220', w, 1);
  }
  for (const [x, y, w] of shape) {
    const filledW = fill >= 1 ? w : fill >= 0.5 ? Math.floor(w / 2) : 0;
    if (filledW > 0) px(g, x, y, '#e84a5a', filledW, 1);
    if (filledW > 0 && y < 3) px(g, x, y, '#ff8a94', Math.min(2, filledW), 1);
  }
  return c;
}

function makeSun() {
  const c = makeCanvas(28, 28);
  const g = c.getContext('2d');
  pixelCircle(g, 14, 14, 7, '#ffdf8a');
  pixelCircle(g, 14, 14, 5, '#fff2c0');
  for (let a = 0; a < 8; a++) {
    const ang = (a / 8) * Math.PI * 2;
    const x = 14 + Math.cos(ang) * 10;
    const y = 14 + Math.sin(ang) * 10;
    px(g, Math.round(x), Math.round(y), '#ffdf8a', 2, 2);
  }
  return c;
}

function makeMoon() {
  const c = makeCanvas(24, 24);
  const g = c.getContext('2d');
  pixelCircle(g, 12, 12, 8, '#e8e8f0');
  pixelCircle(g, 16, 10, 7, 'rgba(10,12,26,1)');
  px(g, 7, 8, '#c8c8d8', 2, 1);
  px(g, 9, 15, '#c8c8d8', 1, 2);
  return c;
}

function makeCloud(seed) {
  const c = makeCanvas(96, 32);
  const g = c.getContext('2d');
  const rand = mulberry32(seed);
  const puffs = 4 + Math.floor(rand() * 4);
  for (let i = 0; i < puffs; i++) {
    const x = 12 + rand() * 68;
    const y = 14 + rand() * 8;
    const r = 5 + rand() * 7;
    pixelEllipse(g, Math.round(x), Math.round(y), Math.round(r), Math.round(r * 0.55), '#e8eef5');
  }
  for (let i = 0; i < puffs; i++) {
    const x = 14 + rand() * 64;
    pixelEllipse(g, Math.round(x), 20 + rand() * 4, 7, 3, '#cdd8e8');
  }
  return c;
}

export function createTextures() {
  const tex = { tiles: {}, walls: {}, items: {}, mobs: {}, ui: {}, bg: {} };
  for (const id of Object.keys(T)) {
    const tileId = T[id];
    if (tileId === T.AIR) continue;
    tex.tiles[tileId] = [0, 1, 2].map((v) => makeTile(tileId, v));
  }
  for (const id of [T.DIRT, T.STONE, T.DEEPSTONE, T.WOOD, T.PLANKS]) {
    tex.walls[id] = [0, 1].map((v) => makeWall(id, v));
  }

  const itemIds = [
    'dirt',
    'stone',
    'wood',
    'sand',
    'planks',
    'glass',
    'torch',
    'brick',
    'snow',
    'cactus',
    'deepstone',
    'hellstone',
    'gel',
    'copper_ore',
    'iron_ore',
    'gold_ore',
    'crystal',
    'watcher_heart',
    'pickaxe_copper',
    'pickaxe_iron',
    'pickaxe_gold',
    'axe_copper',
    'axe_iron',
    'sword_copper',
    'sword_iron',
    'sword_gold',
    'sword_crystal',
    'sword_watcher',
  ];
  for (const id of itemIds) tex.items[id] = makeItemIcon(id, tex.tiles);

  tex.mobs.slime = [0, 1, 2].map(makeSlimeFrame);
  tex.mobs.bat = [0, 1].map(makeBatFrame);
  tex.mobs.demonEye = [0, 1].map(makeDemonEyeFrame);
  tex.mobs.bossEye = makeBossEye();
  tex.mobs.bossPupil = makePupil();

  tex.ui.heartFull = makeHeart(1);
  tex.ui.heartHalf = makeHeart(0.5);
  tex.ui.heartEmpty = makeHeart(0);
  tex.ui.sun = makeSun();
  tex.ui.moon = makeMoon();
  tex.bg.clouds = [makeCloud(11), makeCloud(22), makeCloud(33)];

  return tex;
}
