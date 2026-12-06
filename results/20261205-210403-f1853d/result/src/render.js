// Canvas-Renderer: Himmel, Welt-Chunks, Beleuchtung, Entities, Effekte.
import { CHUNK, clamp, hash2, lerp, mixColor, rgba } from './util.js';
import { T, TILE_DEFS, isSolidTile } from './tiles.js';
import { createTextures, makeCanvas } from './art.js';
import { ITEMS, itemDef } from './items.js';
import { NPC_DATA } from './entities.js';
import { drawHUD, drawMenus, drawDialogue, drawTitleScreen, drawDeathScreen } from './ui.js';

const TILE = 16;

const SKY_STOPS = [
  { p: 0.0, top: '#262a5e', bot: '#e8885a' },
  { p: 0.08, top: '#3a6ab8', bot: '#a8d0e8' },
  { p: 0.25, top: '#3f8fd8', bot: '#a8d8f0' },
  { p: 0.42, top: '#3a5a9a', bot: '#e8a06a' },
  { p: 0.52, top: '#141a3a', bot: '#4a3a5a' },
  { p: 0.62, top: '#070b1e', bot: '#141a38' },
  { p: 0.8, top: '#05081a', bot: '#101530' },
  { p: 0.94, top: '#1a1a44', bot: '#5a4a6a' },
  { p: 1.0, top: '#262a5e', bot: '#e8885a' },
];

function sampleSky(phase) {
  const p = ((phase % 1) + 1) % 1;
  for (let i = 0; i < SKY_STOPS.length - 1; i++) {
    const a = SKY_STOPS[i];
    const b = SKY_STOPS[i + 1];
    if (p >= a.p && p <= b.p) {
      const t = (p - a.p) / (b.p - a.p || 1);
      return { top: mixColor(a.top, b.top, t), bot: mixColor(a.bot, b.bot, t) };
    }
  }
  return { top: SKY_STOPS[0].top, bot: SKY_STOPS[0].bot };
}

function easeOut(t) {
  return 1 - (1 - t) * (1 - t);
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.tex = createTextures();
    this.zoom = 2;
    this.chunkCache = new Map();
    this.lightCanvas = makeCanvas(8, 8);
    this.lightCtx = this.lightCanvas.getContext('2d');
    this.lightData = null;
    this.lightW = 0;
    this.lightH = 0;
    this.torchGlows = [];
    this.resize();
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.dpr = dpr;
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.floor(this.w * dpr);
    this.canvas.height = Math.floor(this.h * dpr);
    this.canvas.style.width = `${this.w}px`;
    this.canvas.style.height = `${this.h}px`;
    this.zoom = clamp(Math.round(this.h / 540), 2, 3);
    this.ctx.imageSmoothingEnabled = false;
  }

  // ------------------------------------------------------------ Haupt-Render
  render(game) {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    game.uiButtons.length = 0;

    if (game.state === 'title') {
      this.drawSky(game, game.titleTime * 3, true);
      this.drawCelestial(game, true);
      this.drawTitleBackdrop(game);
      drawTitleScreen(ctx, game, this.tex, this.w, this.h);
      return;
    }

    this.drawSky(game, game.camera.x, false);

    const cam = {
      x: Math.round(game.camera.x + game.camera.shakeX),
      y: Math.round(game.camera.y + game.camera.shakeY),
    };
    const zoom = this.zoom;
    const left = cam.x - this.w / (2 * zoom);
    const top = cam.y - this.h / (2 * zoom);
    this.view = { left, top, cam, zoom };

    // Welt in Weltkoordinaten zeichnen
    ctx.save();
    ctx.translate(this.w / 2, this.h / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-cam.x, -cam.y);

    this.drawWorld(game, left, top, left + this.w / zoom, top + this.h / zoom);
    this.drawEntities(game);
    this.drawParticles(game);
    this.drawDrops(game);
    this.drawProjectiles(game);
    this.drawCursorWorld(game);

    ctx.restore();

    // Licht (multipliziert die ganze Fläche)
    this.drawLighting(game, left, top, cam);

    // Himmelskörper und Sterne über der Verdunkelung – nur bei Sicht auf den Himmel
    const surf = game.world.surfaceY(Math.floor(game.player.cx / 16));
    if (game.player.cy < (surf + 8) * 16) this.drawCelestial(game, false);

    // Fackel-Glühen additiv
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const g of this.torchGlows) {
      const sx = (g.x - left) * zoom;
      const sy = (g.y - top) * zoom;
      if (sx < -60 || sy < -60 || sx > this.w + 60 || sy > this.h + 60) continue;
      const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, 34 * zoom * 0.8);
      grad.addColorStop(0, 'rgba(255,170,80,0.16)');
      grad.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(sx - 40 * zoom, sy - 40 * zoom, 80 * zoom, 80 * zoom);
    }
    ctx.restore();

    // Vignette
    this.drawVignette(game);

    drawHUD(ctx, game, this.tex, this.w, this.h);
    if (game.dialogue) drawDialogue(ctx, game, this.tex, this.w, this.h);
    if (game.state === 'dead') drawDeathScreen(ctx, game, this.tex, this.w, this.h);
    if (game.menu) drawMenus(ctx, game, this.tex, this.w, this.h);
  }

  // ------------------------------------------------------------ Himmel
  drawSky(game, cameraX, isTitle) {
    const ctx = this.ctx;
    const phase = isTitle ? 0.12 : game.dayPhase;
    const { top, bot } = sampleSky(phase);
    const grad = ctx.createLinearGradient(0, 0, 0, this.h);
    grad.addColorStop(0, top);
    grad.addColorStop(0.62, bot);
    grad.addColorStop(1, bot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.w, this.h);

    const dayFactor = isTitle ? 1 : game.dayFactor;

    // Wolken
    const cloudLayers = [
      { parallax: 0.05, y: 0.1, scale: 2.2, speed: 6, alpha: 0.5 },
      { parallax: 0.09, y: 0.2, scale: 1.6, speed: 10, alpha: 0.42 },
      { parallax: 0.14, y: 0.3, scale: 1.1, speed: 16, alpha: 0.32 },
    ];
    const time = isTitle ? game.titleTime : game.time;
    for (let i = 0; i < cloudLayers.length; i++) {
      const l = cloudLayers[i];
      const tex = this.tex.bg.clouds[i % this.tex.bg.clouds.length];
      const period = 560;
      const drift = time * l.speed - cameraX * l.parallax;
      const offset = ((drift % period) + period) % period;
      const n = Math.ceil(this.w / period) + 2;
      ctx.globalAlpha = l.alpha * (0.35 + 0.65 * dayFactor);
      for (let k = -1; k < n; k++) {
        const x = k * period + offset;
        const y = this.h * l.y + Math.sin((k + i) * 2.3) * 14;
        ctx.drawImage(tex, x, y, tex.width * l.scale, tex.height * l.scale);
      }
      ctx.globalAlpha = 1;
    }

    // Berge
    const horizon = this.h * 0.58;
    const dayMix = dayFactor;
    const layers = [
      { parallax: 0.08, amp: 70, base: 0.16, color: mixColor('#111a2e', '#5a7a9a', dayMix * 0.7), step: 10 },
      { parallax: 0.16, amp: 45, base: 0.09, color: mixColor('#0c1422', '#3a5a5a', dayMix * 0.7), step: 7 },
    ];
    for (const l of layers) {
      ctx.beginPath();
      ctx.moveTo(0, horizon);
      for (let x = 0; x <= this.w + l.step; x += l.step) {
        const wx = (x + cameraX * l.parallax) * 0.004;
        const n = Math.sin(wx * 3.1) * 0.5 + Math.sin(wx * 7.3 + 1.7) * 0.3 + Math.sin(wx * 13.1 + 4.2) * 0.2;
        const y = horizon - this.h * l.base - n * l.amp;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(this.w, horizon + 20);
      ctx.lineTo(0, horizon + 20);
      ctx.closePath();
      ctx.fillStyle = l.color;
      ctx.fill();
    }

    // Baumsilhouette am Horizont
    const treeY = horizon - this.h * 0.03;
    const color = mixColor('#0a1018', '#1e3a2a', dayMix * 0.8);
    ctx.fillStyle = color;
    for (let x = -20; x < this.w + 20; x += 26) {
      const wx = x + cameraX * 0.2;
      const hgt = 16 + hash2(Math.floor(wx / 26), 0, 99) * 26;
      const w = 12 + hash2(Math.floor(wx / 26), 1, 99) * 10;
      ctx.beginPath();
      ctx.moveTo(x, treeY + 8);
      ctx.lineTo(x + w / 2, treeY - hgt);
      ctx.lineTo(x + w, treeY + 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(x + w / 2 - 1, treeY, 2, 16);
    }
    ctx.fillStyle = color;
    ctx.fillRect(0, treeY + 8, this.w, 10);
  }

  drawCelestial(game, isTitle) {
    const ctx = this.ctx;
    const phase = isTitle ? 0.12 : game.dayPhase;
    const dayFactor = isTitle ? 1 : game.dayFactor;

    // Sterne
    const starAlpha = clamp(1 - dayFactor * 1.6, 0, 1);
    if (starAlpha > 0.01 && !isTitle) {
      const twinkle = game.time * 1.5;
      ctx.save();
      for (let i = 0; i < 130; i++) {
        const x = hash2(i, 1, 71) * this.w;
        const y = hash2(i, 2, 71) * this.h * 0.62;
        const tw = 0.55 + 0.45 * Math.sin(twinkle + i * 1.7);
        ctx.globalAlpha = starAlpha * tw * 0.9;
        ctx.fillStyle = i % 7 === 0 ? '#ffe8c0' : '#dfe8ff';
        const s = i % 11 === 0 ? 2 : 1;
        ctx.fillRect(Math.round(x), Math.round(y), s, s);
      }
      ctx.restore();
    }

    // Sonne / Mond
    const isDay = phase < 0.5;
    const progress = isDay ? phase / 0.5 : (phase - 0.5) / 0.5;
    const x = this.w * (0.1 + 0.8 * progress);
    const y = this.h * (0.44 - Math.sin(progress * Math.PI) * 0.32);
    if (isDay) {
      const tex = this.tex.ui.sun;
      ctx.globalAlpha = 0.9;
      ctx.drawImage(tex, x - tex.width, y - tex.height, tex.width * 2, tex.height * 2);
      ctx.globalAlpha = 1;
    } else if (phase > 0.5) {
      const tex = this.tex.ui.moon;
      ctx.globalAlpha = 0.9;
      ctx.drawImage(tex, x - tex.width, y - tex.height, tex.width * 2, tex.height * 2);
      ctx.globalAlpha = 1;
    }
  }

  drawTitleBackdrop(game) {
    const ctx = this.ctx;
    const grad = ctx.createLinearGradient(0, this.h * 0.35, 0, this.h);
    grad.addColorStop(0, 'rgba(5,8,18,0)');
    grad.addColorStop(1, 'rgba(5,8,18,0.92)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.w, this.h);

    // schwebende Glut-Partikel
    for (let i = 0; i < 40; i++) {
      const t = game.titleTime * 0.15 + i * 0.73;
      const x = (hash2(i, 1, 5) * this.w + Math.sin(t) * 30) % this.w;
      const y = (this.h - ((t * 26 + hash2(i, 2, 5) * this.h) % (this.h + 80))) + 20;
      ctx.globalAlpha = 0.15 + 0.2 * hash2(i, 3, 5);
      ctx.fillStyle = i % 3 === 0 ? '#ffcf8a' : '#8ad8c8';
      ctx.fillRect(Math.round(x), Math.round(y), 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  drawVignette(game) {
    const ctx = this.ctx;
    const lowHp = game.mode === 'survival' ? clamp(1 - game.player.hp / game.player.maxHp, 0, 1) : 0;
    const grad = ctx.createRadialGradient(this.w / 2, this.h / 2, Math.min(this.w, this.h) * 0.3, this.w / 2, this.h / 2, Math.max(this.w, this.h) * 0.72);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(0,0,0,${0.32 + lowHp * 0.15})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.w, this.h);

    if (game.player.hurtFlash > 0) {
      ctx.fillStyle = `rgba(200,30,40,${game.player.hurtFlash * 0.4})`;
      ctx.fillRect(0, 0, this.w, this.h);
    }
  }

  // ------------------------------------------------------------ Welt-Chunks
  getChunkCanvas(world, chunk) {
    const key = `${chunk.cx},${chunk.cy}`;
    let entry = this.chunkCache.get(key);
    if (entry && entry.uid === chunk.uid && entry.rev === chunk.rev) {
      entry.lastUse = performance.now();
      return entry.canvas;
    }
    if (!entry) {
      entry = { canvas: makeCanvas(CHUNK * TILE, CHUNK * TILE), uid: chunk.uid, rev: -1, lastUse: 0 };
      this.chunkCache.set(key, entry);
    }
    this.renderChunk(world, chunk, entry.canvas.getContext('2d'));
    entry.uid = chunk.uid;
    entry.rev = chunk.rev;
    entry.lastUse = performance.now();
    return entry.canvas;
  }

  renderChunk(world, chunk, g) {
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, CHUNK * TILE, CHUNK * TILE);
    const baseX = chunk.cx * CHUNK;
    const baseY = chunk.cy * CHUNK;
    for (let ly = 0; ly < CHUNK; ly++) {
      for (let lx = 0; lx < CHUNK; lx++) {
        const idx = ly * CHUNK + lx;
        const tile = chunk.tiles[idx];
        const wall = chunk.walls[idx];
        const sx = lx * TILE;
        const sy = ly * TILE;
        const tx = baseX + lx;
        const ty = baseY + ly;
        const variant = Math.floor(hash2(tx, ty, 42) * 3);
        if (wall && tile === T.AIR) {
          const wt = this.tex.walls[wall];
          if (wt) g.drawImage(wt[variant % wt.length], sx, sy);
        }
        if (tile !== T.AIR) {
          let drawId = tile;
          if (tile === T.GRASS) {
            const above = ly > 0 ? chunk.tiles[(ly - 1) * CHUNK + lx] : world.getTile(tx, ty - 1);
            if (isSolidTile(above)) drawId = T.DIRT;
          }
          const variants = this.tex.tiles[drawId];
          if (variants) g.drawImage(variants[variant % variants.length], sx, sy);
          if (drawId === T.GRASS) {
            const above = ly > 0 ? chunk.tiles[(ly - 1) * CHUNK + lx] : world.getTile(tx, ty - 1);
            if (above === T.AIR) this.drawGrassDecor(g, sx, sy, tx, ty);
          }
        }
      }
    }
  }

  drawGrassDecor(g, sx, sy, tx, ty) {
    const r = hash2(tx, ty, 777);
    if (r > 0.9) {
      // Blume
      const colors = ['#e86a8a', '#e8d05a', '#a87ae8', '#e88a4a'];
      const col = colors[Math.floor(hash2(tx, ty, 778) * colors.length)];
      g.fillStyle = '#4c7a2e';
      g.fillRect(sx + 7, sy + 1, 1, 4);
      g.fillStyle = col;
      g.fillRect(sx + 6, sy, 3, 2);
      g.fillRect(sx + 7, sy - 1, 1, 1);
      g.fillStyle = '#fff0a0';
      g.fillRect(sx + 7, sy, 1, 1);
    } else if (r > 0.62) {
      g.fillStyle = '#4c7a2e';
      const h = 2 + Math.floor(hash2(tx, ty, 779) * 3);
      g.fillRect(sx + 4, sy + 1 - h, 1, h);
      g.fillRect(sx + 8, sy + 1 - h + 1, 1, h - 1);
      g.fillRect(sx + 11, sy + 1 - h, 1, h);
    }
  }

  drawWorld(game, left, top, right, bottom) {
    const ctx = this.ctx;
    const world = game.world;
    const tx0 = Math.floor(left / TILE) - 1;
    const ty0 = Math.floor(top / TILE) - 1;
    const tx1 = Math.floor(right / TILE) + 1;
    const ty1 = Math.floor(bottom / TILE) + 1;
    const cx0 = Math.floor(tx0 / CHUNK);
    const cy0 = Math.floor(ty0 / CHUNK);
    const cx1 = Math.floor(tx1 / CHUNK);
    const cy1 = Math.floor(ty1 / CHUNK);
    for (let cy = cy0; cy <= cy1; cy++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        const chunk = world.getChunk(cx, cy);
        const canvas = this.getChunkCanvas(world, chunk);
        ctx.drawImage(canvas, cx * CHUNK * TILE, cy * CHUNK * TILE);
      }
    }
    // Cache begrenzen
    if (this.chunkCache.size > 40) {
      const entries = [...this.chunkCache.entries()].sort((a, b) => a[1].lastUse - b[1].lastUse);
      for (let i = 0; i < entries.length - 30; i++) this.chunkCache.delete(entries[i][0]);
    }
  }

  // ------------------------------------------------------------ Beleuchtung
  drawLighting(game, left, top, cam) {
    const world = game.world;
    const zoom = this.zoom;
    const tx0 = Math.floor(left / TILE) - 1;
    const ty0 = Math.floor(top / TILE) - 1;
    const W = Math.ceil(this.w / zoom / TILE) + 3;
    const H = Math.ceil(this.h / zoom / TILE) + 3;

    const tiles = new Uint8Array(W * H);
    for (let j = 0; j < H; j++) {
      for (let i = 0; i < W; i++) {
        tiles[j * W + i] = world.getTile(tx0 + i, ty0 + j);
      }
    }

    const light = new Uint8Array(W * H);
    const queue = [];
    const push = (idx, level) => {
      if (level > light[idx]) {
        light[idx] = level;
        queue.push(idx);
      }
    };

    // Himmelslicht von oben
    const skyLevel = Math.round(4 + 11 * game.dayFactor);
    for (let i = 0; i < W; i++) {
      let l = skyLevel;
      for (let j = 0; j < H; j++) {
        const idx = j * W + i;
        if (isSolidTile(tiles[idx])) l = Math.max(0, l - 6);
        if (l <= 0) break;
        push(idx, l);
      }
    }

    // Lichtquellen
    this.torchGlows = [];
    for (let j = 0; j < H; j++) {
      for (let i = 0; i < W; i++) {
        const id = tiles[j * W + i];
        if (id === T.AIR) continue;
        const def = TILE_DEFS[id];
        if (def && def.light) push(j * W + i, def.light);
        if (id === T.TORCH) {
          this.torchGlows.push({ x: (tx0 + i) * TILE + 8, y: (ty0 + j) * TILE + 6 });
        }
      }
    }

    // Spielerlicht
    const p = game.player;
    const ptx = Math.floor(p.cx / TILE) - tx0;
    const pty = Math.floor(p.cy / TILE) - ty0;
    if (ptx >= 0 && pty >= 0 && ptx < W && pty < H) push(pty * W + ptx, 9);
    if (game.boss && !game.boss.dead) {
      const bx = Math.floor(game.boss.cx / TILE) - tx0;
      const by = Math.floor(game.boss.cy / TILE) - ty0;
      if (bx >= 0 && by >= 0 && bx < W && by < H) push(by * W + bx, 10);
    }

    // Ausbreitung
    for (let head = 0; head < queue.length; head++) {
      const idx = queue[head];
      const l = light[idx];
      if (l <= 1) continue;
      const x = idx % W;
      const y = (idx / W) | 0;
      if (x > 0) {
        const n = idx - 1;
        push(n, l - (isSolidTile(tiles[n]) ? 3 : 1));
      }
      if (x < W - 1) {
        const n = idx + 1;
        push(n, l - (isSolidTile(tiles[n]) ? 3 : 1));
      }
      if (y > 0) {
        const n = idx - W;
        push(n, l - (isSolidTile(tiles[n]) ? 3 : 1));
      }
      if (y < H - 1) {
        const n = idx + W;
        push(n, l - (isSolidTile(tiles[n]) ? 3 : 1));
      }
    }

    // Bild bauen
    if (this.lightW !== W || this.lightH !== H) {
      this.lightCanvas.width = W;
      this.lightCanvas.height = H;
      this.lightCtx = this.lightCanvas.getContext('2d');
      this.lightData = this.lightCtx.createImageData(W, H);
      this.lightW = W;
      this.lightH = H;
    }
    const data = this.lightData.data;
    for (let idx = 0; idx < W * H; idx++) {
      const v = Math.max(0.045, Math.pow(light[idx] / 15, 0.9));
      const o = idx * 4;
      data[o] = Math.round(255 * v);
      data[o + 1] = Math.round(252 * v);
      data[o + 2] = Math.round(242 * v);
      data[o + 3] = 255;
    }
    this.lightCtx.putImageData(this.lightData, 0, 0);

    const screenX = (tx0 * TILE - left) * zoom;
    const screenY = (ty0 * TILE - top) * zoom;
    const ctx = this.ctx;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(this.lightCanvas, screenX, screenY, W * TILE * zoom, H * TILE * zoom);
    ctx.restore();
  }

  // ------------------------------------------------------------ Entities
  drawEntities(game) {
    const ctx = this.ctx;
    const list = [];
    const { player, world } = game;
    list.push({ y: player.y + player.h, draw: () => this.drawPlayer(game) });
    for (const npc of game.npcs) list.push({ y: npc.y + npc.h, draw: () => this.drawNpc(game, npc) });
    for (const mob of game.mobs) if (!mob.dead) list.push({ y: mob.y + mob.h, draw: () => this.drawMob(game, mob) });
    if (game.rival && !game.rival.dead) list.push({ y: game.rival.y + game.rival.h, draw: () => this.drawRival(game) });
    if (game.boss && !game.boss.dead) list.push({ y: game.boss.y + game.boss.h, draw: () => this.drawBoss(game) });
    list.sort((a, b) => a.y - b.y);
    for (const item of list) item.draw();

    // Welttexte
    for (const ft of game.floatTexts) {
      const alpha = clamp(ft.life / ft.maxLife, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.font = 'bold 7px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y) + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
      ctx.globalAlpha = 1;
    }
  }

  drawShadow(x, feetY, width, world) {
    const ctx = this.ctx;
    const tx = Math.floor(x / TILE);
    const startTy = Math.floor((feetY + 1) / TILE);
    let groundY = null;
    for (let i = 0; i < 12; i++) {
      const id = world.getTile(tx, startTy + i);
      if (isSolidTile(id)) {
        groundY = (startTy + i) * TILE;
        break;
      }
    }
    if (groundY === null) return;
    const dist = groundY - feetY;
    const alpha = 0.26 * (1 - dist / (12 * TILE));
    if (alpha <= 0.01) return;
    const rx = width * (0.6 - (dist / (12 * TILE)) * 0.35);
    ctx.save();
    ctx.fillStyle = `rgba(0,0,0,${alpha})`;
    ctx.beginPath();
    ctx.ellipse(Math.round(x), Math.round(groundY - 1), Math.max(2, rx), Math.max(1, rx * 0.32), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawPlayer(game) {
    const p = game.player;
    if (p.dead) return;
    const ctx = this.ctx;
    this.drawShadow(p.cx, p.y + p.h, 13, game.world);
    if (p.invuln > 0 && Math.floor(p.invuln * 14) % 2 === 0) return;

    const item = p.selectedItem();
    const def = item ? itemDef(item) : null;
    const toolIcon = item && (def.kind === 'tool' || item === 'torch') ? this.tex.items[item] : null;
    const swing = p.swingPhase;
    let armAngle = -0.25;
    if (p.acting) {
      if (def && def.tool === 'sword') armAngle = lerp(-1.9, 1.1, easeOut(swing));
      else armAngle = lerp(-2.2, 1.0, easeOut(swing));
    }

    this.drawHumanoid(ctx, {
      x: p.cx,
      y: p.y + p.h,
      facing: p.facing,
      walkPhase: p.walkPhase,
      onGround: p.onGround,
      airborne: !p.onGround,
      palette: {
        shirt: '#2fa6a0',
        shirtDark: '#1e6f6b',
        pants: '#33415c',
        pantsDark: '#242c40',
        skin: '#e8b98a',
        skinDark: '#c8946a',
        hair: '#5a3a26',
        boots: '#2b2233',
      },
      armAngle,
      toolIcon,
      flash: p.hurtFlash > 0.15,
      hat: null,
    });
  }

  drawNpc(game, npc) {
    const ctx = this.ctx;
    const d = NPC_DATA[npc.id];
    this.drawShadow(npc.cx, npc.y + npc.h, 12, game.world);
    this.drawHumanoid(ctx, {
      x: npc.cx,
      y: npc.y + npc.h,
      facing: npc.facing,
      walkPhase: npc.walkPhase,
      onGround: npc.onGround,
      palette: {
        shirt: d.shirt,
        shirtDark: mixColor(d.shirt, '#000000', 0.3),
        pants: d.pants,
        pantsDark: mixColor(d.pants, '#000000', 0.3),
        skin: d.skin,
        skinDark: mixColor(d.skin, '#000000', 0.25),
        hair: d.hair,
        boots: '#241c1a',
      },
      armAngle: Math.sin(npc.animTime * 1.5) * 0.1 - 0.2,
      toolIcon: null,
      flash: false,
      hat: d.hat,
    });

    // Name, wenn in der Nähe
    const dist = Math.hypot(game.player.cx - npc.cx, game.player.cy - npc.cy);
    if (dist < 90) {
      const label = `${d.name} · ${d.title}`;
      ctx.font = 'bold 6px ui-monospace, monospace';
      ctx.textAlign = 'center';
      const w = ctx.measureText(label).width + 6;
      ctx.fillStyle = 'rgba(10,12,20,0.72)';
      ctx.fillRect(Math.round(npc.cx - w / 2), Math.round(npc.y - 16), w, 9);
      ctx.fillStyle = '#f0e8d8';
      ctx.fillText(label, Math.round(npc.cx), Math.round(npc.y - 9));
      if (dist < 46) {
        ctx.fillStyle = '#ffdf8a';
        ctx.fillText('E', Math.round(npc.cx), Math.round(npc.y - 18));
      }
    }
  }

  drawRival(game) {
    const r = game.rival;
    const ctx = this.ctx;
    this.drawShadow(r.cx, r.y + r.h, 12, game.world);
    if (r.hurt > 0.6) return;
    const armAngle = r.swing > 0 ? lerp(-1.9, 1.1, easeOut(1 - r.swing)) : -0.3;
    this.drawHumanoid(ctx, {
      x: r.cx,
      y: r.y + r.h,
      facing: r.facing,
      walkPhase: r.walkPhase,
      onGround: r.onGround,
      palette: {
        shirt: '#3a2a3a',
        shirtDark: '#221822',
        pants: '#2a1a24',
        pantsDark: '#1a1018',
        skin: '#d8a878',
        skinDark: '#b88858',
        hair: '#1a1218',
        boots: '#140e12',
      },
      armAngle,
      toolIcon: this.tex.items.sword_iron,
      flash: r.hurt > 0.5,
      hat: 'helmet',
      helmetColor: '#8a2a3a',
    });
    // Lebensbalken
    const w = 30;
    const ratio = clamp(r.hp / r.maxHp, 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(Math.round(r.cx - w / 2), Math.round(r.y - 10), w, 4);
    ctx.fillStyle = '#e84a5a';
    ctx.fillRect(Math.round(r.cx - w / 2) + 1, Math.round(r.y - 9), Math.round((w - 2) * ratio), 2);
    ctx.font = 'bold 6px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd8d8';
    ctx.fillText('Rivale', Math.round(r.cx), Math.round(r.y - 13));
  }

  drawMob(game, mob) {
    const ctx = this.ctx;
    this.drawShadow(mob.cx, mob.y + mob.h, Math.min(18, mob.w), game.world);
    const bob = Math.sin(mob.animTime * 3) * 1;
    switch (mob.type) {
      case 'slime': {
        const airborne = !mob.onGround;
        const frame = airborne ? 2 : Math.floor(mob.animTime * 4) % 2;
        const tex = this.tex.mobs.slime[frame];
        ctx.drawImage(tex, Math.round(mob.cx - tex.width / 2), Math.round(mob.y + mob.h - tex.height));
        break;
      }
      case 'bat': {
        const frame = Math.floor(mob.animTime * 10) % 2;
        const tex = this.tex.mobs.bat[frame];
        ctx.drawImage(tex, Math.round(mob.cx - tex.width / 2), Math.round(mob.cy - tex.height / 2));
        break;
      }
      case 'demonEye': {
        const frame = Math.floor(mob.animTime * 5) % 2;
        const tex = this.tex.mobs.demonEye[frame];
        ctx.drawImage(tex, Math.round(mob.cx - tex.width / 2), Math.round(mob.cy - tex.height / 2 + bob));
        break;
      }
      case 'zombie':
      case 'skeleton': {
        const isSkel = mob.type === 'skeleton';
        this.drawHumanoid(ctx, {
          x: mob.cx,
          y: mob.y + mob.h,
          facing: mob.facing,
          walkPhase: mob.animTime * 6,
          onGround: mob.onGround,
          palette: isSkel
            ? {
                shirt: '#5a5a4a',
                shirtDark: '#3a3a2e',
                pants: '#4a4a3a',
                pantsDark: '#2a2a20',
                skin: '#d8d0b8',
                skinDark: '#a8a088',
                hair: null,
                boots: '#2a2a20',
              }
            : {
                shirt: '#4a5a3a',
                shirtDark: '#2f3a24',
                pants: '#3a3a2a',
                pantsDark: '#242418',
                skin: '#7aa85a',
                skinDark: '#5a7a3a',
                hair: '#2a3a1a',
                boots: '#1a1a12',
              },
          armAngle: -1.35 + Math.sin(mob.animTime * 6) * 0.08,
          toolIcon: null,
          flash: mob.hurt > 0.55,
          hat: isSkel ? null : undefined,
          armsForward: true,
        });
        break;
      }
    }
  }

  drawBoss(game) {
    const b = game.boss;
    const ctx = this.ctx;
    this.drawShadow(b.cx, b.y + b.h, 40, game.world);
    const t = b.animTime;

    // Sturmwolke
    ctx.save();
    for (let i = 0; i < 9; i++) {
      const ang = (i / 9) * Math.PI * 2 + t * 0.5;
      const rx = 52 + Math.sin(t * 1.7 + i) * 10;
      const ry = 30 + Math.cos(t * 1.3 + i) * 6;
      const x = b.cx + Math.cos(ang) * rx;
      const y = b.cy + Math.sin(ang) * ry * 0.6;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(40,30,60,0.5)' : 'rgba(24,18,40,0.55)';
      ctx.beginPath();
      ctx.ellipse(x, y, 22, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (b.state === 'telegraph') {
      ctx.strokeStyle = 'rgba(200,160,255,0.9)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      let lx = b.cx;
      let ly = b.y - 10;
      for (let i = 0; i < 7; i++) {
        lx += (Math.random() - 0.5) * 26;
        ly -= 8 + Math.random() * 10;
        ctx.lineTo(lx, ly);
      }
      ctx.stroke();
    }
    ctx.restore();

    // Auge
    const tex = this.tex.mobs.bossEye;
    const scale = 1.05 + Math.sin(t * 2) * 0.02 + (b.state === 'telegraph' ? 0.05 : 0);
    const blink = b.blink > 0 ? Math.max(0.05, Math.abs(Math.sin((b.blink / 0.22) * Math.PI))) : 1;
    ctx.save();
    ctx.translate(Math.round(b.cx), Math.round(b.cy));
    ctx.scale(scale, scale * blink);
    ctx.drawImage(tex, -tex.width / 2, -tex.height / 2);
    // Pupille Richtung Spieler
    const p = game.player;
    const ang = Math.atan2(p.cy - b.cy, p.cx - b.cx);
    const ox = Math.cos(ang) * 5;
    const oy = Math.sin(ang) * 5;
    const pupil = this.tex.mobs.bossPupil;
    ctx.drawImage(pupil, Math.round(ox - pupil.width / 2), Math.round(oy - pupil.height / 2));
    if (b.hurt > 0) {
      ctx.globalAlpha = b.hurt * 0.5;
      ctx.fillStyle = '#ffb0c0';
      ctx.beginPath();
      ctx.arc(0, 0, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  // Gemeinsames Zeichnen eines menschenartigen Wesens (Pixel-Rects).
  drawHumanoid(ctx, o) {
    const { x, y, facing, palette: pal } = o;
    const walk = Math.sin(o.walkPhase || 0);
    const moving = Math.abs(walk) > 0.05;
    const flash = o.flash;
    const shirt = flash ? '#ffffff' : pal.shirt;
    const shirtDark = flash ? '#eeeeee' : pal.shirtDark;
    const skin = flash ? '#ffffff' : pal.skin;
    const skinDark = flash ? '#eeeeee' : pal.skinDark;
    const pants = flash ? '#ffffff' : pal.pants;
    const pantsDark = flash ? '#eeeeee' : pal.pantsDark;
    const hair = flash ? '#ffffff' : pal.hair;

    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(facing, 1);

    const bob = moving && o.onGround ? Math.abs(Math.sin(o.walkPhase)) : 0;
    const bodyY = -Math.round(bob);
    const backLift = moving && o.onGround ? Math.round(Math.max(0, walk) * 2) : 0;
    const frontLift = moving && o.onGround ? Math.round(Math.max(0, -walk) * 2) : 0;

    // Hinteres Bein
    const legSwing = moving ? Math.round(walk * 3) : 0;
    ctx.fillStyle = pantsDark;
    ctx.fillRect(-5 - legSwing * 0.5, -11 + bodyY - backLift, 5, 9);
    ctx.fillStyle = pal.boots && !flash ? pal.boots : '#333333';
    ctx.fillRect(-5 - legSwing * 0.5, -3 + bodyY - backLift, 5, 3);

    // Hinterer Arm
    ctx.fillStyle = shirtDark;
    const backArmSwing = moving ? Math.round(-walk * 2) : 0;
    ctx.fillRect(-7 + Math.round(backArmSwing * 0.4), -21 + bodyY, 3, 8);
    ctx.fillStyle = skinDark;
    ctx.fillRect(-7 + Math.round(backArmSwing * 0.4), -13 + bodyY, 3, 3);

    // Vorderes Bein
    const legSwing2 = moving ? -Math.round(walk * 3) : 0;
    ctx.fillStyle = pants;
    ctx.fillRect(0 + legSwing2 * 0.5, -11 + bodyY - frontLift, 5, 9);
    ctx.fillStyle = pal.boots && !flash ? pal.boots : '#333333';
    ctx.fillRect(0 + legSwing2 * 0.5, -3 + bodyY - frontLift, 5, 3);

    // Körper
    ctx.fillStyle = shirt;
    ctx.fillRect(-6, -22 + bodyY, 12, 12);
    ctx.fillStyle = shirtDark;
    ctx.fillRect(-6, -22 + bodyY, 3, 12);
    ctx.fillRect(-6, -13 + bodyY, 12, 2);
    // Gürtel
    ctx.fillStyle = flash ? '#ffffff' : '#3a2a1a';
    ctx.fillRect(-6, -12 + bodyY, 12, 2);
    ctx.fillStyle = flash ? '#ffffff' : '#c8a050';
    ctx.fillRect(-1, -12 + bodyY, 2, 2);

    // Hals + Kopf
    ctx.fillStyle = skinDark;
    ctx.fillRect(-2, -25 + bodyY, 4, 3);
    ctx.fillStyle = skin;
    ctx.fillRect(-5, -33 + bodyY, 10, 9);
    // Schatten im Gesicht
    ctx.fillStyle = skinDark;
    ctx.fillRect(-5, -25 + bodyY, 10, 1);
    // Auge
    if (!flash) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(1, -30 + bodyY, 3, 2);
      ctx.fillStyle = '#2a2030';
      ctx.fillRect(3, -30 + bodyY, 1, 2);
    }

    // Haare / Hut
    if (o.hat === 'helmet') {
      ctx.fillStyle = flash ? '#ffffff' : o.helmetColor || '#8a8a9a';
      ctx.fillRect(-6, -35 + bodyY, 12, 4);
      ctx.fillRect(-6, -32 + bodyY, 2, 4);
      ctx.fillRect(4, -32 + bodyY, 2, 4);
      ctx.fillStyle = flash ? '#ffffff' : '#5a5a6a';
      ctx.fillRect(-6, -32 + bodyY, 12, 1);
    } else if (o.hat === 'bandana') {
      ctx.fillStyle = flash ? '#ffffff' : '#d84a6a';
      ctx.fillRect(-6, -34 + bodyY, 12, 3);
      ctx.fillRect(-6, -32 + bodyY, 2, 3);
    } else if (hair) {
      ctx.fillStyle = hair;
      ctx.fillRect(-5, -35 + bodyY, 10, 3);
      ctx.fillRect(-5, -33 + bodyY, 3, 4);
      ctx.fillRect(3, -33 + bodyY, 2, 2);
    }

    // Vorderer Arm + Werkzeug
    const armAngle = o.armAngle ?? -0.2;
    ctx.save();
    ctx.translate(3, -20 + bodyY);
    ctx.rotate(armAngle);
    ctx.fillStyle = shirt;
    ctx.fillRect(-1, 0, 3, 8);
    ctx.fillStyle = skin;
    ctx.fillRect(-1, 7, 3, 3);
    if (o.toolIcon) {
      ctx.save();
      ctx.translate(0, 9);
      ctx.rotate(-0.35);
      ctx.drawImage(o.toolIcon, -4, -13);
      ctx.restore();
    }
    ctx.restore();

    ctx.restore();
  }

  // ------------------------------------------------------------ Effekte
  drawParticles(game) {
    const ctx = this.ctx;
    for (const p of game.particles) {
      const alpha = p.fade ? clamp(p.life / p.maxLife, 0, 1) : 1;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  drawDrops(game) {
    const ctx = this.ctx;
    for (const d of game.drops) {
      const tex = this.tex.items[d.itemId];
      const bob = Math.sin(d.bob) * 1.5;
      const size = 12;
      if (!tex) continue;
      ctx.save();
      ctx.globalAlpha = d.life < 30 ? 0.4 + 0.6 * Math.abs(Math.sin(d.life * 6)) : 1;
      ctx.shadowColor = rgba(itemDef(d.itemId).color || '#ffffff', 0.7);
      ctx.shadowBlur = 6;
      ctx.drawImage(tex, Math.round(d.x - size / 2 + 4), Math.round(d.y - size / 2 + 4 + bob), size, size);
      ctx.restore();
    }
  }

  drawProjectiles(game) {
    const ctx = this.ctx;
    for (const pr of game.projectiles) {
      const r = 7 + Math.sin(pr.animTime * 12) * 1.5;
      const grad = ctx.createRadialGradient(pr.x, pr.y, 0, pr.x, pr.y, r * 2.4);
      grad.addColorStop(0, 'rgba(255,230,255,0.95)');
      grad.addColorStop(0.3, 'rgba(200,120,255,0.8)');
      grad.addColorStop(1, 'rgba(120,40,200,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, r * 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f0d8ff';
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawCursorWorld(game) {
    const ctx = this.ctx;
    const m = game.mouseWorld;
    const tx = Math.floor(m.x / TILE);
    const ty = Math.floor(m.y / TILE);
    const target = game.mineTarget;
    if (target) {
      const x = target.x * TILE;
      const y = target.y * TILE;
      ctx.strokeStyle = target.mineable ? 'rgba(255,255,255,0.75)' : 'rgba(255,90,90,0.75)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(x, y, TILE, TILE);

      // Abbau-Risse
      if (target.progress > 0.02 && target.progress < 1) {
        this.drawCracks(tx, ty, target.progress);
      }
    } else if (game.canPlaceAt(tx, ty)) {
      ctx.strokeStyle = 'rgba(140,255,160,0.6)';
      ctx.lineWidth = 1;
      ctx.strokeRect(tx * TILE + 0.5, ty * TILE + 0.5, TILE - 1, TILE - 1);
    }
  }

  drawCracks(tx, ty, progress) {
    const ctx = this.ctx;
    const stage = clamp(Math.ceil(progress * 6), 1, 6);
    ctx.save();
    ctx.translate(tx * TILE, ty * TILE);
    ctx.strokeStyle = `rgba(20,12,10,${0.35 + progress * 0.45})`;
    ctx.lineWidth = 1;
    for (let i = 0; i < stage; i++) {
      const r1 = hash2(tx * 7 + i, ty * 13, 31);
      const r2 = hash2(tx * 5, ty * 9 + i, 32);
      const sx = r1 * 16;
      const sy = r2 * 16;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      let x = sx;
      let y = sy;
      for (let k = 0; k < 3; k++) {
        x += (hash2(tx + i, ty + k, 33) - 0.5) * 8;
        y += (hash2(tx + k, ty + i, 34) - 0.5) * 8;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
}
