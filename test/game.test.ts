import { describe, expect, it } from 'vitest';

import { Game, HEIGHT, idleInput, type Input } from '../src/game/game.ts';

const DT = 1 / 120;
/** A good player: follows the ball but hits it off-centre, so it does not bounce straight up forever. */
const bot = (g: Game, i: number) => ({ pointerX: (g.balls[0]?.x ?? 240) + 28 * Math.sin(i / 37) });

const tick = (g: Game, input: Partial<Input> = {}, n = 1) => {
  for (let i = 0; i < n; i++) g.update(DT, { ...idleInput(), ...input });
};

function served(levels: string[][], seed = 1) {
  const g = new Game(seed, levels);
  tick(g, { launch: true }); // title → serve
  tick(g, { launch: true }); // serve → playing
  return g;
}

describe('Game', () => {
  it('starts on the title screen and serves from the paddle', () => {
    const g = new Game(1);
    expect(g.phase).toBe('title');
    tick(g, { launch: true });
    expect(g.phase).toBe('serve');
    tick(g, { right: true }, 30);
    const ball = g.balls[0]!;
    expect(ball.x).toBeCloseTo(g.paddle.x + g.paddle.w / 2);
    tick(g, { launch: true });
    expect(g.phase).toBe('playing');
    expect(ball.vy).toBeLessThan(0);
  });

  it('breaks bricks, scores with combo and clears the level', () => {
    const g = served([['..........', '..........', '1111111111']], 3);
    const ball = g.balls[0]!;
    // Aim straight up at the row.
    ball.vx = 0;
    ball.vy = -1;
    tick(g, {}, 240);
    expect(g.bricks.length).toBeLessThan(10);
    expect(g.score).toBeGreaterThan(0);
    // Let a bot play out the rest of the level.
    for (let i = 0; i < 120 * 120 && g.phase === 'playing'; i++) tick(g, bot(g, i));
    expect(g.phase).toBe('won');
    expect(g.bricks).toHaveLength(0);
  });

  it('loses a life when the ball falls and ends the game at zero', () => {
    const g = served([['1111111111']]);
    for (let life = 3; life > 0; life--) {
      const ball = g.balls[0]!;
      ball.x = 10; // far from the paddle
      ball.y = HEIGHT - 20;
      ball.vx = 0;
      ball.vy = 1;
      g.paddle.x = 380;
      tick(g, { pointerX: 420 }, 60);
      expect(g.lives).toBe(life - 1);
      if (life > 1) {
        expect(g.phase).toBe('serve');
        tick(g, { launch: true });
      }
    }
    expect(g.phase).toBe('gameOver');
    expect(g.drainEvents().some((e) => e.type === 'gameOver')).toBe(true);
    tick(g, { launch: true });
    expect([g.phase, g.lives, g.score]).toEqual(['serve', 3, 0]);
  });

  it('applies power-ups', () => {
    const g = served([['1111111111']]);
    g.apply({ kind: 'multi', x: 0, y: 0 });
    expect(g.balls).toHaveLength(3);
    g.apply({ kind: 'life', x: 0, y: 0 });
    expect(g.lives).toBe(4);
    const normal = g.speed;
    g.apply({ kind: 'slow', x: 0, y: 0 });
    expect(g.speed).toBeCloseTo(normal * 0.7);
    g.apply({ kind: 'wide', x: 0, y: 0 });
    tick(g, { pointerX: 240 }, 120);
    expect(g.paddle.w).toBeGreaterThan(120);
  });

  it('keeps the ball inside the walls and pauses', () => {
    const g = served([['1111111111']]);
    tick(g, { pause: true });
    expect(g.phase).toBe('paused');
    const before = { ...g.balls[0]! };
    tick(g, {}, 30);
    expect(g.balls[0]).toEqual(before);
    tick(g, { pause: true });
    for (let i = 0; i < 2000; i++) {
      tick(g, bot(g, i));
      for (const b of g.balls) {
        expect(b.x).toBeGreaterThanOrEqual(b.r - 0.001);
        expect(b.x).toBeLessThanOrEqual(480 - b.r + 0.001);
        expect(b.y).toBeGreaterThanOrEqual(b.r - 0.001);
      }
    }
  });

  it('is deterministic for a given seed', () => {
    const run = () => {
      const g = served([['1111111111', '2222222222']], 99);
      for (let i = 0; i < 3000; i++) tick(g, bot(g, i));
      return [g.score, g.bricks.length, g.phase];
    };
    expect(run()).toEqual(run());
  });
});
