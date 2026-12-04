import { Sfx } from './engine/audio.ts';
import { InputState } from './engine/input.ts';
import { startLoop } from './engine/loop.ts';
import { Game, WIDTH } from './game/game.ts';
import { Renderer } from './render.ts';
import { loadBest, saveBest } from './storage.ts';
import './style.css';

const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const game = new Game();
const renderer = new Renderer(canvas, reducedMotion);
const input = new InputState(canvas, WIDTH);
const sfx = new Sfx();
let best = loadBest();

input.onFirstInteraction = () => sfx.unlock();
input.onToggleMute = () => (sfx.muted = !sfx.muted);
// Pause automatically when the tab is hidden.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.phase === 'playing') game.phase = 'paused';
});

let lastRender = performance.now();
startLoop(
  (dt) => {
    game.update(dt, input.take());
    const events = game.drainEvents();
    renderer.handle(events);
    for (const e of events) {
      if (e.type === 'paddle') sfx.paddle();
      else if (e.type === 'wall') sfx.wall();
      else if (e.type === 'brick') {
        if (e.kind === 'steel') sfx.steel();
        else sfx.brick(e.destroyed ? 2 : 0);
      } else if (e.type === 'power') sfx.power();
      else if (e.type === 'lose' || e.type === 'gameOver') sfx.lose();
      else if (e.type === 'levelClear' || e.type === 'won') sfx.win();
    }
    if (game.score > best && (game.phase === 'gameOver' || game.phase === 'won' || game.phase === 'levelClear')) {
      best = game.score;
      saveBest(best);
    }
  },
  () => {
    const now = performance.now();
    renderer.draw(game, best, sfx.muted, Math.min(0.05, (now - lastRender) / 1000));
    lastRender = now;
  },
);

// Exposed for automated end-to-end checks and debugging in the console.
Object.assign(window, { __game: game });
