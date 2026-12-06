// Einstiegspunkt: Canvas, Eingabe, Audio, Spiel und die Frame-Schleife.
import { Input } from './input.js';
import { AudioEngine } from './audio.js';
import { Renderer } from './render.js';
import { Game } from './game.js';

const canvas = document.getElementById('game');
const input = new Input(canvas);
const audio = new AudioEngine();
input.onFirstGesture = () => audio.unlock();

const renderer = new Renderer(canvas);
const game = new Game(canvas, input, audio, renderer);

window.addEventListener('resize', () => renderer.resize());
window.addEventListener('pagehide', () => game.saveOnExit());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) game.saveOnExit();
});

// Für manuelle Checks in der Konsole.
window.__terrakern = { game, renderer, input };

const STEP = 1 / 60;
let last = performance.now();
let acc = 0;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  let steps = 0;
  while (acc >= STEP && steps < 5) {
    game.update(STEP);
    input.endFrame();
    acc -= STEP;
    steps++;
  }
  if (steps === 5) acc = 0;
  renderer.render(game);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
