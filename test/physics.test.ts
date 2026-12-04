import { describe, expect, it } from 'vitest';

import { COLS, LEVELS, parseLevel } from '../src/game/levels.ts';
import { circleRect, enforceMinVertical, MAX_BOUNCE, paddleBounce, reflect } from '../src/game/physics.ts';
import { mulberry32 } from '../src/game/rng.ts';

const rect = { x: 0, y: 0, w: 100, h: 20 };

describe('circleRect', () => {
  it('detects overlap from each side with the right normal', () => {
    expect(circleRect({ x: 50, y: -5, r: 7 }, rect)).toMatchObject({ nx: 0, ny: -1, depth: 2 });
    expect(circleRect({ x: 50, y: 24, r: 7 }, rect)).toMatchObject({ nx: 0, ny: 1, depth: 3 });
    expect(circleRect({ x: 105, y: 10, r: 7 }, rect)).toMatchObject({ nx: 1, ny: 0, depth: 2 });
    expect(circleRect({ x: 50, y: -8, r: 7 }, rect)).toBeNull();
  });

  it('uses the diagonal normal on corners', () => {
    const hit = circleRect({ x: 104, y: -3, r: 7 }, rect)!;
    expect(hit.nx).toBeCloseTo(0.8);
    expect(hit.ny).toBeCloseTo(-0.6);
  });

  it('pushes out along the shallowest axis when the centre is inside', () => {
    expect(circleRect({ x: 3, y: 10, r: 7 }, rect)).toMatchObject({ nx: -1, ny: 0, depth: 10 });
    expect(circleRect({ x: 50, y: 18, r: 7 }, rect)).toMatchObject({ nx: 0, ny: 1, depth: 9 });
  });
});

describe('bounces', () => {
  it('reflects only when moving into the surface', () => {
    expect(reflect({ x: 3, y: 4 }, 0, -1)).toEqual({ x: 3, y: -4 });
    expect(reflect({ x: 3, y: -4 }, 0, -1)).toEqual({ x: 3, y: -4 });
  });

  it('aims by paddle position and keeps speed', () => {
    const centre = paddleBounce(300, 0);
    expect(centre.x).toBeCloseTo(0);
    expect(centre.y).toBeCloseTo(-300);
    const edge = paddleBounce(300, 1.5); // clamped to the edge
    expect(Math.atan2(edge.x, -edge.y)).toBeCloseTo(MAX_BOUNCE);
    expect(Math.hypot(edge.x, edge.y)).toBeCloseTo(300);
  });

  it('never lets the ball travel almost horizontally', () => {
    const v = enforceMinVertical({ x: 299, y: 2 });
    expect(Math.abs(v.y)).toBeCloseTo(Math.hypot(299, 2) * 0.25);
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(Math.hypot(299, 2));
    expect(enforceMinVertical({ x: 100, y: -200 })).toEqual({ x: 100, y: -200 });
  });
});

describe('levels', () => {
  it('parses every bundled level', () => {
    for (const level of LEVELS) expect(parseLevel(level).length).toBeGreaterThan(0);
  });

  it('maps symbols to bricks and rejects bad input', () => {
    expect(parseLevel(['1.#*3.....'.padEnd(COLS, '.')])).toEqual([
      { col: 0, row: 0, hp: 1, kind: 'normal' },
      { col: 2, row: 0, hp: Infinity, kind: 'steel' },
      { col: 3, row: 0, hp: 1, kind: 'bonus' },
      { col: 4, row: 0, hp: 3, kind: 'normal' },
    ]);
    expect(() => parseLevel(['111'])).toThrow(/10 characters/);
    expect(() => parseLevel(['x'.repeat(COLS)])).toThrow(/unknown brick/);
    expect(() => parseLevel(['#'.repeat(COLS)])).toThrow(/nothing to break/);
  });
});

it('seeded random numbers repeat', () => {
  const a = mulberry32(42);
  const b = mulberry32(42);
  expect([a(), a(), a()]).toEqual([b(), b(), b()]);
});
