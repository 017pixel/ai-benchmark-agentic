// Logik-Tests ohne Browser (Node).
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world.js';
import { Game } from '../src/game.js';
import { T, isSolidTile } from '../src/tiles.js';
import { addItem } from '../src/items.js';

// localStorage nachbilden
const storage = new Map();
globalThis.localStorage = {
  getItem: (k) => (storage.has(k) ? storage.get(k) : null),
  setItem: (k, v) => storage.set(k, String(v)),
  removeItem: (k) => storage.delete(k),
};
storage.clear();

function makeGame(seed = 12345) {
  const mouse = { x: 640, y: 360, left: false, right: false, leftPressed: false, rightPressed: false, wheel: 0 };
  const keys = new Set();
  const pressed = new Set();
  const input = {
    mouse,
    keys,
    down: (c) => keys.has(c),
    pressed: (c) => pressed.has(c),
    mouseDown: (b) => (b === 0 ? mouse.left : mouse.right),
    mousePressed: (b) => (b === 0 ? mouse.leftPressed : mouse.rightPressed),
    endFrame() {
      pressed.clear();
      mouse.leftPressed = false;
      mouse.rightPressed = false;
      mouse.wheel = 0;
    },
  };
  const game = new Game({ style: {} }, input, { muted: true, play() {} }, { zoom: 2, w: 1280, h: 720 });
  game.setupNewWorld(seed, 0);
  const step = (n = 1) => {
    for (let i = 0; i < n; i++) {
      game.update(1 / 60);
      input.endFrame();
    }
  };
  return { game, step, mouse, keys, pressed };
}

test('Weltgenerierung ist deterministisch und unendlich', () => {
  const a = new World(999);
  const b = new World(999);
  assert.equal(a.surfaceY(0), a.villageY);
  for (const [x, y] of [[0, 40], [123, -5], [500, 80], [1234, 200]]) {
    assert.equal(a.getTile(x, y), b.getTile(x, y));
  }
  const far = a.getTile(100000, 100);
  assert.ok(far >= 0 && far < 20);
  const c = new World(1000);
  let diff = 0;
  for (let x = -50; x < 50; x += 5) if (a.surfaceY(x) !== c.surfaceY(x)) diff++;
  assert.ok(diff > 0);
  assert.ok(a.chunks.size > 0);
});

test('Startdorf hat Häuser, Türen und Altar', () => {
  const w = new World(4242);
  const gy = w.villageY;
  assert.equal(w.getTile(-8, gy - 3), T.ALTAR);
  assert.equal(w.getTile(-22, gy - 3), T.PLANKS); // Hauswand
  assert.equal(w.getTile(-20, gy - 2), T.TORCH); // Fackel innen
  assert.equal(w.getTile(-14, gy - 2), T.AIR); // Türöffnung
  assert.equal(w.getTile(0, gy - 1), T.AIR); // Spawn frei
  assert.ok(isSolidTile(w.getTile(0, gy)));
});

test('Spieler fällt auf den Boden, läuft und springt', () => {
  const { game, step, keys, pressed } = makeGame();
  step(40);
  const p = game.player;
  assert.ok(p.onGround, 'Spieler steht auf dem Boden');
  const y0 = p.y;
  pressed.add('Space');
  step(1);
  keys.add('Space');
  step(1);
  keys.delete('Space');
  assert.ok(p.y < y0 || p.vy < 0, 'Sprung bewegt nach oben');
  step(60);
  const x0 = p.x;
  keys.add('KeyD');
  step(40);
  keys.delete('KeyD');
  assert.ok(p.x > x0, 'Laufen nach rechts');
});

test('Kreativmodus: Fliegen, keine Herzen, kein Schaden', () => {
  const { game, step, keys } = makeGame();
  step(30);
  game.toggleMode();
  assert.equal(game.mode, 'creative');
  const p = game.player;
  const y0 = p.y;
  keys.add('Space');
  step(40);
  keys.delete('Space');
  assert.ok(p.y < y0, 'Fliegt nach oben');
  const hp = p.hp;
  p.takeDamage(40, 0, game);
  assert.equal(p.hp, hp, 'Kein Schaden im Kreativmodus');
  game.toggleMode();
  assert.equal(game.mode, 'survival');
});

test('Survival: Schaden reduziert Herzen', () => {
  const { game, step } = makeGame();
  step(10);
  const p = game.player;
  const before = p.hp;
  p.takeDamage(12, 0, game);
  assert.ok(p.hp < before);
  assert.ok(p.invuln > 0);
});

test('Bergbau, Drops und Platzieren', () => {
  const { game, step, mouse } = makeGame();
  step(60);
  const p = game.player;
  const tx = Math.floor(p.cx / 16) + 1;
  const ty = Math.floor((p.y + p.h) / 16);
  assert.ok(isSolidTile(game.world.getTile(tx, ty)), 'Ziel ist ein solider Block');
  mouse.x = (tx * 16 + 8 - game.camera.x) * 2 + 640;
  mouse.y = (ty * 16 + 8 - game.camera.y) * 2 + 360;
  mouse.left = true;
  step(60);
  mouse.left = false;
  assert.equal(game.world.getTile(tx, ty), T.AIR, 'Block wurde abgebaut');
  step(120); // Drop aufsammeln
  const dirtSlot = p.inventory.findIndex((s) => s && s.id === 'dirt');
  assert.ok(dirtSlot >= 0, 'Erde im Inventar');

  p.selected = dirtSlot;
  const count = p.inventory[dirtSlot].count;
  mouse.x = (tx * 16 + 8 - game.camera.x) * 2 + 640;
  mouse.y = (ty * 16 + 8 - game.camera.y) * 2 + 360;
  mouse.right = true;
  step(5);
  mouse.right = false;
  assert.ok(isSolidTile(game.world.getTile(tx, ty)), 'Block wurde platziert');
  assert.equal(p.inventory[dirtSlot]?.count ?? 0, count - 1);
});

test('Speichern und Laden erhält Spieler, Inventar und Weltänderungen', () => {
  const { game, step, mouse } = makeGame(777);
  step(60);
  const p = game.player;
  addItem(p.inventory, 'gold_ore', 3);
  p.addXp(60, game);
  const tx = Math.floor(p.cx / 16) + 1;
  const ty = Math.floor((p.y + p.h) / 16);
  mouse.x = (tx * 16 + 8 - game.camera.x) * 2 + 640;
  mouse.y = (ty * 16 + 8 - game.camera.y) * 2 + 360;
  mouse.left = true;
  step(60);
  mouse.left = false;
  assert.equal(game.world.getTile(tx, ty), T.AIR);
  assert.ok(game.saveWorld(0));
  assert.ok(game.slots.slots[0]);

  const { game: g2, step: step2 } = makeGame(777);
  step2(10);
  g2.loadWorld(0);
  step2(20);
  assert.equal(g2.player.level, game.player.level);
  assert.equal(g2.player.maxHp, game.player.maxHp);
  assert.equal(g2.world.getTile(tx, ty), T.AIR, 'Weltänderung wiederhergestellt');
  assert.ok(g2.player.inventory.some((s) => s && s.id === 'gold_ore'));
});

test('PvP-Duell beschwört Rivalen und zählt Kills', () => {
  const { game, step } = makeGame();
  step(30);
  game.togglePvp();
  assert.equal(game.pvp, true);
  assert.ok(game.rival, 'Rivale existiert');
  game.rival.takeDamage(99999, 1, game);
  assert.equal(game.pvpKills, 1);
  game.togglePvp();
  assert.equal(game.rival, null);
});

test('Bossfight: Beschwören, Besiegen, Belohnung', () => {
  const { game, step } = makeGame();
  step(30);
  game.summonBoss();
  assert.ok(game.boss);
  assert.equal(game.boss.name, 'Das Auge des Sturms');
  const hp = game.boss.hp;
  game.boss.takeDamage(50, game);
  assert.ok(game.boss.hp < hp);
  game.boss.takeDamage(99999, game);
  assert.equal(game.bossDefeated, true);
  assert.equal(game.boss, null);
  assert.ok(game.questsDone.has('boss'));
  assert.ok(game.drops.some((d) => d.itemId === 'watcher_heart'));
});

test('Quests: Holz sammeln schaltet Belohnung frei', () => {
  const { game } = makeGame();
  addItem(game.player.inventory, 'wood', 10);
  game.onItemCollected('wood', 10);
  assert.ok(game.questsDone.has('wood'));
  assert.ok(game.player.inventory.some((s) => s && s.id === 'torch'));
});

test('Crafting und Kreativ-Palette', () => {
  const { game } = makeGame();
  addItem(game.player.inventory, 'wood', 2);
  const before = game.player.inventory.filter(Boolean).length;
  game.handleAction('craft:0'); // 1 Holz -> 4 Bretter
  assert.ok(game.player.inventory.some((s) => s && s.id === 'planks' && s.count === 4));
  assert.equal(game.player.inventory.filter(Boolean).length >= before - 1, true);

  game.toggleMode();
  assert.equal(game.mode, 'creative');
  game.player.selected = 5;
  game.handleAction('palette:stone');
  assert.equal(game.player.inventory[5]?.id, 'stone');
  assert.equal(game.player.inventory[5]?.count, 999);

  game.player.inventory[6] = { id: 'torch', count: 3 };
  game.handleAction('swap:6');
  assert.equal(game.player.inventory[5]?.id, 'torch');
  assert.equal(game.player.inventory[6]?.id, 'stone');
});

test('Tag und Nacht wechseln sich ab', () => {
  const { game } = makeGame();
  game.time = 0;
  game.updateTime(0);
  assert.equal(game.isNight, false);
  game.time = 300;
  game.updateTime(0);
  assert.equal(game.isNight, true);
  game.time = 60;
  game.updateTime(0);
  assert.equal(game.isNight, false);
});
