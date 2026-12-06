// Unendliche, deterministische Welt in Chunks.
import { CHUNK, clamp, fbm2, hash2, lerp, noise1, noise2, smoothstep } from './util.js';
import { T, TILE_DEFS, isSolidTile } from './tiles.js';

const chunkKey = (cx, cy) => `${cx},${cy}`;

let uidCounter = 1;

export class World {
  constructor(seed = 1) {
    this.seed = seed >>> 0;
    this.chunks = new Map();
    this.mods = new Map(); // chunkKey -> Map(localIndex -> tile)
    this.version = 0;
    this.villageY = this.rawSurface(0);
    this.village = { x0: -26, x1: 30, y: this.villageY };
    this.altar = { x: -8, y: this.villageY - 3 };
    this.spawnX = 0;
    this.dirtyChunks = new Set();
  }

  // ---------- Terrain-Grundform ----------
  rawSurface(tx) {
    return Math.floor(
      52 +
        noise1(tx * 0.018, this.seed + 11) * 6 +
        noise1(tx * 0.005, this.seed + 23) * 14 +
        noise1(tx * 0.065, this.seed + 31) * 1.5
    );
  }

  surfaceY(tx) {
    const d = Math.abs(tx);
    const f = 1 - smoothstep((d - 32) / 24);
    return Math.round(lerp(this.rawSurface(tx), this.villageY, f));
  }

  biomeAt(tx) {
    if (Math.abs(tx) < 36) return 'forest';
    const b = noise1(tx * 0.0022, this.seed + 77);
    if (b > 0.45) return 'desert';
    if (b < -0.48) return 'snow';
    return 'forest';
  }

  isVillage(tx) {
    return tx >= this.village.x0 && tx <= this.village.x1;
  }

  // ---------- Chunks ----------
  getChunk(cx, cy) {
    const key = chunkKey(cx, cy);
    let chunk = this.chunks.get(key);
    if (!chunk) {
      chunk = this.generateChunk(cx, cy);
      this.chunks.set(key, chunk);
    }
    return chunk;
  }

  peekChunk(cx, cy) {
    return this.chunks.get(chunkKey(cx, cy)) || null;
  }

  getTile(tx, ty) {
    const cx = Math.floor(tx / CHUNK);
    const cy = Math.floor(ty / CHUNK);
    const chunk = this.getChunk(cx, cy);
    const lx = tx - cx * CHUNK;
    const ly = ty - cy * CHUNK;
    return chunk.tiles[ly * CHUNK + lx];
  }

  getWall(tx, ty) {
    const cx = Math.floor(tx / CHUNK);
    const cy = Math.floor(ty / CHUNK);
    const chunk = this.getChunk(cx, cy);
    const lx = tx - cx * CHUNK;
    const ly = ty - cy * CHUNK;
    return chunk.walls[ly * CHUNK + lx];
  }

  isSolid(tx, ty) {
    return isSolidTile(this.getTile(tx, ty));
  }

  isSolidPx(x, y) {
    return this.isSolid(Math.floor(x / 16), Math.floor(y / 16));
  }

  setTile(tx, ty, id, record = true) {
    const cx = Math.floor(tx / CHUNK);
    const cy = Math.floor(ty / CHUNK);
    const chunk = this.getChunk(cx, cy);
    const lx = tx - cx * CHUNK;
    const ly = ty - cy * CHUNK;
    const idx = ly * CHUNK + lx;
    if (chunk.tiles[idx] === id) return;
    chunk.tiles[idx] = id;
    chunk.rev++;
    this.version++;
    this.dirtyChunks.add(chunkKey(cx, cy));
    if (record) {
      const key = chunkKey(cx, cy);
      let map = this.mods.get(key);
      if (!map) {
        map = new Map();
        this.mods.set(key, map);
      }
      map.set(idx, id);
    }
  }

  setWall(tx, ty, id) {
    const cx = Math.floor(tx / CHUNK);
    const cy = Math.floor(ty / CHUNK);
    const chunk = this.getChunk(cx, cy);
    const lx = tx - cx * CHUNK;
    const ly = ty - cy * CHUNK;
    chunk.walls[ly * CHUNK + lx] = id;
  }

  // Sorgt dafür, dass rund um eine Pixelposition Chunks geladen sind.
  ensureArea(px, py, radius = 2) {
    const ccx = Math.floor(px / 16 / CHUNK);
    const ccy = Math.floor(py / 16 / CHUNK);
    for (let cy = ccy - 2; cy <= ccy + 2; cy++) {
      for (let cx = ccx - radius; cx <= ccx + radius; cx++) this.getChunk(cx, cy);
    }
  }

  // Entfernt weit entfernte Chunks, Modifikationen bleiben erhalten.
  evictFar(px, py, keep = 300) {
    if (this.chunks.size <= keep) return;
    const ccx = Math.floor(px / 16 / CHUNK);
    const ccy = Math.floor(py / 16 / CHUNK);
    const entries = [...this.chunks.entries()]
      .map(([key, chunk]) => {
        const dx = chunk.cx - ccx;
        const dy = chunk.cy - ccy;
        return { key, d: dx * dx + dy * dy };
      })
      .filter((e) => e.d > 25)
      .sort((a, b) => b.d - a.d);
    const removeCount = Math.min(entries.length, this.chunks.size - keep + 50);
    for (let i = 0; i < removeCount; i++) this.chunks.delete(entries[i].key);
  }

  // ---------- Generierung ----------
  generateChunk(cx, cy) {
    const tiles = new Uint8Array(CHUNK * CHUNK);
    const walls = new Uint8Array(CHUNK * CHUNK);
    const startX = cx * CHUNK;
    const startY = cy * CHUNK;

    for (let ly = 0; ly < CHUNK; ly++) {
      const ty = startY + ly;
      for (let lx = 0; lx < CHUNK; lx++) {
        const tx = startX + lx;
        const idx = ly * CHUNK + lx;
        const sy = this.surfaceY(tx);
        const depth = ty - sy;
        const biome = this.biomeAt(tx);

        let id = T.AIR;
        if (depth >= 0) {
          const dirtDepth = 4 + Math.floor(hash2(tx >> 3, 0, this.seed + 5) * 5);
          if (depth === 0) {
            id = biome === 'desert' ? T.SAND : biome === 'snow' ? T.SNOW : T.GRASS;
          } else if (depth < dirtDepth) {
            id = biome === 'desert' ? T.SAND : T.DIRT;
          } else if (depth < dirtDepth + 7) {
            id = T.DIRT;
          } else if (depth > 270) {
            id = T.DEEPSTONE;
          } else {
            id = T.STONE;
          }

          // Höhlen
          if (id !== T.AIR && this.shouldCarve(tx, ty, depth)) id = T.AIR;

          // Erze nur im Stein
          if (id === T.STONE || id === T.DEEPSTONE) {
            id = this.oreAt(tx, ty, depth, id);
          }
          // Glutstein in der Tiefe
          if (id === T.DEEPSTONE && depth > 330 && noise2(tx * 0.25, ty * 0.25, this.seed + 777) > 0.52) {
            id = T.HELLSTONE;
          }
        }

        tiles[idx] = id;

        // Hintergrundwand für unterirdische Luft
        if (id === T.AIR && depth > 1) {
          if (depth < 7) walls[idx] = T.DIRT;
          else if (depth < 270) walls[idx] = T.STONE;
          else walls[idx] = T.DEEPSTONE;
        } else if (depth > 1 && id !== T.AIR && depth < 7) {
          walls[idx] = T.DIRT;
        } else if (depth > 1 && id !== T.AIR) {
          walls[idx] = depth > 270 ? T.DEEPSTONE : T.STONE;
        }
      }
    }

    const chunk = { cx, cy, tiles, walls, rev: 0, uid: uidCounter++ };

    // Bäume / Kakteen
    this.applyTrees(chunk);
    // Startdorf
    this.applyVillage(chunk);
    // Gespeicherte Änderungen
    this.applyModsToChunk(chunk);

    return chunk;
  }

  shouldCarve(tx, ty, depth) {
    if (depth < 1) return false;
    if (this.isVillage(tx) && depth < 14) return false;
    const n = fbm2(tx * 0.045, ty * 0.045, this.seed + 900, 3);
    const worm = Math.abs(fbm2(tx * 0.026, ty * 0.026, this.seed + 901, 2));
    const depthT = clamp((depth - 4) / 40, 0, 1);
    if (depth > 4 && n > 0.36 - depthT * 0.17) return true;
    if (depth > 10 && worm < 0.055) return true;
    if (depth > 55 && n > 0.2) return true;
    if (depth >= 2 && depth <= 6 && worm < 0.03 && !this.isVillage(tx)) return true;
    return false;
  }

  oreAt(tx, ty, depth, base) {
    if (depth <= 5) return base;
    if (depth > 7 && depth < 70 && noise2(tx * 0.33, ty * 0.33, this.seed + 301) > 0.55) return T.COPPER;
    if (depth > 25 && depth < 160 && noise2(tx * 0.3, ty * 0.3, this.seed + 401) > 0.6) return T.IRON;
    if (depth > 60 && depth < 330 && noise2(tx * 0.28, ty * 0.28, this.seed + 501) > 0.64) return T.GOLD;
    if (depth > 120 && noise2(tx * 0.3, ty * 0.3, this.seed + 601) > 0.68) return T.CRYSTAL;
    return base;
  }

  applyTrees(chunk) {
    const startX = chunk.cx * CHUNK;
    const startY = chunk.cy * CHUNK;
    const syAt = (tx) => this.surfaceY(tx);

    for (let tx = startX - 3; tx <= startX + CHUNK + 3; tx++) {
      if (this.isVillage(tx)) continue;
      const biome = this.biomeAt(tx);

      if (biome === 'desert') {
        const cell = Math.floor(tx / 9);
        const baseX = cell * 9 + Math.floor(hash2(cell, 2, this.seed + 811) * 9);
        if (baseX !== tx || hash2(cell, 3, this.seed + 812) > 0.45) continue;
        const base = syAt(tx);
        const h = 2 + Math.floor(hash2(cell, 4, this.seed + 813) * 3);
        for (let i = 1; i <= h; i++) this.putInChunk(chunk, tx, base - i, T.CACTUS);
        continue;
      }

      const cell = Math.floor(tx / 7);
      const baseX = cell * 7 + Math.floor(hash2(cell, 0, this.seed + 555) * 7);
      if (baseX !== tx) continue;
      if (hash2(cell, 1, this.seed + 556) > 0.6) continue;
      const base = syAt(tx);
      const h = 4 + Math.floor(hash2(cell, 2, this.seed + 557) * 4);
      // Stamm
      for (let i = 1; i <= h; i++) this.putInChunk(chunk, tx, base - i, T.WOOD);
      // Krone
      const top = base - h;
      for (let dx = -2; dx <= 2; dx++) {
        for (let dy = -2; dy <= 2; dy++) {
          if (dx * dx + dy * dy > 7.2) continue;
          this.putInChunk(chunk, tx + dx, top + dy, T.LEAVES, true);
        }
      }
      this.putInChunk(chunk, tx, top - 2, T.LEAVES, true);
    }
  }

  putInChunk(chunk, tx, ty, id, onlyAir = false) {
    const lx = tx - chunk.cx * CHUNK;
    const ly = ty - chunk.cy * CHUNK;
    if (lx < 0 || ly < 0 || lx >= CHUNK || ly >= CHUNK) return;
    const idx = ly * CHUNK + lx;
    if (onlyAir && chunk.tiles[idx] !== T.AIR) return;
    chunk.tiles[idx] = id;
  }

  // ---------- Startdorf ----------
  applyVillage(chunk) {
    const gy = this.villageY;
    const inX = (x) => x >= this.village.x0 - 6 && x <= this.village.x1 + 6;
    const startX = chunk.cx * CHUNK;
    if (startX + CHUNK < this.village.x0 - 8 || startX > this.village.x1 + 8) return;
    const startY = chunk.cy * CHUNK;
    if (startY + CHUNK < gy - 14 || startY > gy + 4) return;

    const set = (x, y, id, wall = null) => {
      const lx = x - startX;
      const ly = y - startY;
      if (lx < 0 || ly < 0 || lx >= CHUNK || ly >= CHUNK) return;
      const idx = ly * CHUNK + lx;
      chunk.tiles[idx] = id;
      if (wall !== null) chunk.walls[idx] = wall;
    };
    const get = (x, y) => {
      const lx = x - startX;
      const ly = y - startY;
      if (lx < 0 || ly < 0 || lx >= CHUNK || ly >= CHUNK) return T.AIR;
      return chunk.tiles[ly * CHUNK + lx];
    };

    // Weg aus Erde
    if (inX(0)) {
      for (let x = -22; x <= 26; x++) {
        if (get(x, gy) === T.GRASS) set(x, gy, T.DIRT);
      }
    }

    const houses = [
      { x: -22, w: 9, h: 7 },
      { x: 3, w: 9, h: 6 },
      { x: 15, w: 10, h: 7 },
    ];

    for (const house of houses) {
      const top = gy - house.h;
      for (let x = house.x; x < house.x + house.w; x++) {
        for (let y = top; y < gy; y++) {
          const edge = x === house.x || x === house.x + house.w - 1 || y === top;
          if (edge) set(x, y, T.PLANKS, T.WOOD);
          else set(x, y, T.AIR, T.PLANKS);
        }
      }
      // Türöffnung in der rechten Wand
      set(house.x + house.w - 1, gy - 1, T.AIR, T.PLANKS);
      set(house.x + house.w - 1, gy - 2, T.AIR, T.PLANKS);
      // Fenster
      set(house.x + 2, top + 2, T.GLASS, T.PLANKS);
      set(house.x + house.w - 3, top + 2, T.GLASS, T.PLANKS);
      // Fackeln innen
      set(house.x + 2, gy - 2, T.TORCH);
      set(house.x + house.w - 3, gy - 2, T.TORCH);
      // Dach
      for (let r = 0; r < 3; r++) {
        for (let x = house.x - r; x < house.x + house.w + r; x++) {
          if (get(x, top - 1 - r) === T.AIR) set(x, top - 1 - r, T.PLANKS);
        }
      }
    }

    // Altar
    const ax = -8;
    for (let dx = -1; dx <= 1; dx++) {
      set(ax + dx, gy - 1, T.BRICK);
      set(ax + dx, gy - 2, T.BRICK);
    }
    set(ax, gy - 3, T.ALTAR);

    // Laternen
    for (const lx of [-12, 13]) {
      set(lx, gy - 1, T.WOOD);
      set(lx, gy - 2, T.WOOD);
      set(lx, gy - 3, T.WOOD);
      set(lx, gy - 4, T.TORCH);
    }
  }

  // ---------- Modifikationen / Speicherstand ----------
  applyModsToChunk(chunk) {
    const map = this.mods.get(chunkKey(chunk.cx, chunk.cy));
    if (!map) return;
    for (const [idx, tile] of map) chunk.tiles[idx] = tile;
  }

  serializeMods() {
    const out = [];
    for (const [key, map] of this.mods) {
      const [cx, cy] = key.split(',').map(Number);
      for (const [idx, tile] of map) out.push([cx, cy, idx, tile]);
    }
    return out;
  }

  loadMods(list) {
    this.mods.clear();
    this.chunks.clear();
    this.dirtyChunks.clear();
    for (const [cx, cy, idx, tile] of list || []) {
      const key = chunkKey(cx, cy);
      let map = this.mods.get(key);
      if (!map) {
        map = new Map();
        this.mods.set(key, map);
      }
      map.set(idx, tile);
    }
    this.version++;
  }

  // Höhe des Bodens unter einer Position (für Spawns/Deko), maxTiles begrenzt.
  groundBelow(tx, ty, maxTiles = 200) {
    for (let i = 0; i < maxTiles; i++) {
      const id = this.getTile(tx, ty + i);
      if (isSolidTile(id)) return ty + i;
    }
    return null;
  }

  // Sucht einen freien Platz mit Boden in der Nähe.
  // Rückgabe: x = Tile-Mitte in Pixeln, y = Oberkante des Bodens in Pixeln.
  findSpawn(tx, ty, maxTiles = 60) {
    const sy = this.surfaceY(tx);
    const start = Math.min(ty, sy - 2);
    const ground = this.groundBelow(tx, start, maxTiles);
    if (ground === null) return null;
    // drei freie Tiles über dem Boden?
    for (let up = 1; up <= 3; up++) {
      const y = ground - up;
      if (this.getTile(tx, y) === T.AIR && this.getTile(tx, y - 1) === T.AIR) {
        return { x: tx * 16 + 8, y: ground * 16 };
      }
    }
    return null;
  }

  // Sucht freie Luft in einer Umgebung (für fliegende Monster).
  findAir(tx, ty, radius = 10) {
    for (let r = 0; r <= radius; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const x = tx + dx;
          const y = ty + dy;
          if (this.getTile(x, y) === T.AIR && this.getTile(x, y + 1) === T.AIR && this.getTile(x, y - 1) === T.AIR) {
            return { x: x * 16 + 8, y: y * 16 + 8 };
          }
        }
      }
    }
    return null;
  }
}
