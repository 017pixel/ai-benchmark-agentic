// Render-Smoke-Test mit Canvas-Attrappe: alle Zeichenpfade laufen ohne Browser.
import test from 'node:test';
import assert from 'node:assert/strict';

function makeMockContext(canvas) {
  const noop = () => {};
  const base = {
    canvas,
    save: noop,
    restore: noop,
    translate: noop,
    scale: noop,
    rotate: noop,
    setTransform: noop,
    resetTransform: noop,
    fillRect: noop,
    strokeRect: noop,
    clearRect: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    arc: noop,
    ellipse: noop,
    fill: noop,
    stroke: noop,
    clip: noop,
    fillText: noop,
    strokeText: noop,
    drawImage: noop,
    putImageData: noop,
    createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop }),
    measureText: (s) => ({ width: String(s).length * 6 }),
    createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    getImageData: (x, y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
  };
  return new Proxy(base, {
    get(target, prop) {
      if (prop in target) return target[prop];
      return noop;
    },
    set(target, prop, value) {
      target[prop] = value;
      return true;
    },
  });
}

function makeMockCanvas() {
  const canvas = { width: 300, height: 150, style: {} };
  canvas.getContext = () => makeMockContext(canvas);
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1280, height: 720 });
  return canvas;
}

test('Renderer zeichnet Titel, Welt, Menüs, Boss und Tod ohne Fehler', async () => {
  const storage = new Map();
  globalThis.localStorage = {
    getItem: (k) => (storage.has(k) ? storage.get(k) : null),
    setItem: (k, v) => storage.set(k, String(v)),
    removeItem: (k) => storage.delete(k),
  };
  globalThis.window = {
    innerWidth: 1280,
    innerHeight: 720,
    devicePixelRatio: 2,
    addEventListener() {},
  };
  globalThis.document = { createElement: () => makeMockCanvas() };

  const { Renderer } = await import('../src/render.js');
  const { Game } = await import('../src/game.js');

  const canvas = makeMockCanvas();
  const mouse = { x: 640, y: 360, left: false, right: false, leftPressed: false, rightPressed: false, wheel: 0 };
  const pressed = new Set();
  const input = {
    mouse,
    down: () => false,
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
  const renderer = new Renderer(canvas);
  const game = new Game(canvas, input, { muted: true, play() {} }, renderer);
  const frame = () => {
    game.update(1 / 60);
    input.endFrame();
    renderer.render(game);
  };

  for (let i = 0; i < 20; i++) frame();
  assert.ok(game.uiButtons.some((b) => b.action === 'newWorld'), 'Titelknöpfe vorhanden');

  game.setupNewWorld(2024, 0);
  for (let i = 0; i < 120; i++) frame();
  assert.equal(game.state, 'playing');

  for (const menu of ['pause', 'craft', 'palette', 'help', 'save', 'load']) {
    game.menu = menu;
    if (menu === 'save' || menu === 'load') game.slots = { slots: [null, null, null], lastSlot: 0 };
    for (let i = 0; i < 3; i++) frame();
  }
  game.menu = null;

  game.openDialogue(game.npcs[0]);
  for (let i = 0; i < 60; i++) frame();
  game.closeDialogue();

  game.summonBoss();
  game.togglePvp();
  game.toggleMode();
  for (let i = 0; i < 120; i++) frame();
  game.boss.takeDamage(99999, game);
  game.toggleMode();
  game.togglePvp();
  for (let i = 0; i < 60; i++) frame();

  game.menu = 'palette';
  for (let i = 0; i < 3; i++) frame();
  game.menu = null;

  game.player.takeDamage(99999, game.player.cx, game, true);
  for (let i = 0; i < 30; i++) frame();
  assert.equal(game.state, 'dead');
  game.respawn();
  for (let i = 0; i < 30; i++) frame();
  assert.equal(game.state, 'playing');

  game.toTitle();
  for (let i = 0; i < 30; i++) frame();
  assert.equal(game.state, 'title');
});
