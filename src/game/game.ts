import { COLS, LEVELS, parseLevel, type BrickKind } from './levels.ts';
import { circleRect, clamp, enforceMinVertical, paddleBounce, reflect, type Rect } from './physics.ts';
import { mulberry32 } from './rng.ts';

export const WIDTH = 480;
export const HEIGHT = 640;

const MARGIN = 16;
const GAP = 4;
const BRICK_TOP = 84;
const BRICK_H = 20;
export const BRICK_W = (WIDTH - 2 * MARGIN - (COLS - 1) * GAP) / COLS;

const PADDLE_Y = HEIGHT - 48;
const PADDLE_H = 12;
const PADDLE_W = 84;
const PADDLE_SPEED = 520;
const BALL_R = 7;
const BASE_SPEED = 300;
const MAX_SPEED = 540;
const START_LIVES = 3;

export type Phase = 'title' | 'serve' | 'playing' | 'paused' | 'levelClear' | 'gameOver' | 'won';
export type PowerKind = 'wide' | 'multi' | 'slow' | 'life';

export interface Brick extends Rect {
  hp: number;
  maxHp: number;
  kind: BrickKind;
}

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

export interface PowerUp extends Rect {
  kind: PowerKind;
}

export interface Paddle extends Rect {
  /** Target width; the drawn width eases towards it. */
  targetW: number;
}

/** Things the renderer and audio react to; drained every frame. */
export type GameEvent =
  | { type: 'brick'; x: number; y: number; destroyed: boolean; kind: BrickKind }
  | { type: 'paddle' | 'wall' | 'lose' | 'levelClear' | 'gameOver' | 'won' | 'serve' }
  | { type: 'power'; kind: PowerKind; x: number; y: number };

export interface Input {
  left: boolean;
  right: boolean;
  /** Paddle centre requested by mouse/touch, in world units; null when not using a pointer. */
  pointerX: number | null;
  /** Edge-triggered: true for one update when the player presses launch/confirm. */
  launch: boolean;
  /** Edge-triggered pause toggle. */
  pause: boolean;
}

export const idleInput = (): Input => ({ left: false, right: false, pointerX: null, launch: false, pause: false });

const POWER_DURATION = { wide: 12, slow: 10 } as const;

export class Game {
  phase: Phase = 'title';
  level = 0;
  score = 0;
  lives = START_LIVES;
  combo = 0;
  time = 0;
  paddle: Paddle = { x: (WIDTH - PADDLE_W) / 2, y: PADDLE_Y, w: PADDLE_W, h: PADDLE_H, targetW: PADDLE_W };
  balls: Ball[] = [];
  bricks: Brick[] = [];
  powerUps: PowerUp[] = [];
  wideUntil = 0;
  slowUntil = 0;
  events: GameEvent[] = [];
  private paddleHits = 0;
  private random: () => number;

  constructor(
    seed = Date.now(),
    private levels: string[][] = LEVELS,
  ) {
    this.random = mulberry32(seed);
    this.loadLevel(0);
  }

  get speed(): number {
    const base = Math.min(MAX_SPEED, BASE_SPEED + this.level * 20 + this.paddleHits * 6);
    return this.time < this.slowUntil ? base * 0.7 : base;
  }

  get breakableLeft(): number {
    return this.bricks.filter((b) => b.kind !== 'steel').length;
  }

  loadLevel(index: number): void {
    this.level = index;
    this.bricks = parseLevel(this.levels[index]!).map((s) => ({
      x: MARGIN + s.col * (BRICK_W + GAP),
      y: BRICK_TOP + s.row * (BRICK_H + GAP),
      w: BRICK_W,
      h: BRICK_H,
      hp: s.hp,
      maxHp: s.hp,
      kind: s.kind,
    }));
    this.powerUps = [];
    this.paddleHits = 0;
    this.wideUntil = this.slowUntil = 0;
    this.resetBall();
  }

  private resetBall(): void {
    this.balls = [{ x: this.paddle.x + this.paddle.w / 2, y: PADDLE_Y - BALL_R - 1, vx: 0, vy: 0, r: BALL_R }];
    this.combo = 0;
  }

  newGame(): void {
    this.score = 0;
    this.lives = START_LIVES;
    this.time = 0;
    this.loadLevel(0);
    this.phase = 'serve';
  }

  update(dt: number, input: Input): void {
    if (input.pause && (this.phase === 'playing' || this.phase === 'serve' || this.phase === 'paused')) {
      this.phase = this.phase === 'paused' ? 'playing' : 'paused';
      return;
    }
    switch (this.phase) {
      case 'title':
      case 'gameOver':
      case 'won':
        if (input.launch) this.newGame();
        return;
      case 'paused':
        return;
      case 'levelClear':
        if (input.launch) {
          this.loadLevel(this.level + 1);
          this.phase = 'serve';
        }
        return;
    }

    this.time += dt;
    this.movePaddle(dt, input);

    if (this.phase === 'serve') {
      const ball = this.balls[0]!;
      ball.x = this.paddle.x + this.paddle.w / 2;
      ball.y = PADDLE_Y - BALL_R - 1;
      if (input.launch) {
        // A small random angle so serves are not identical.
        const v = paddleBounce(this.speed, (this.random() - 0.5) * 0.6);
        ball.vx = v.x;
        ball.vy = v.y;
        this.phase = 'playing';
        this.events.push({ type: 'serve' });
      }
      return;
    }

    // Sub-steps keep fast balls from tunnelling through thin bricks.
    const steps = Math.ceil((this.speed * dt) / (BALL_R * 0.5));
    for (let i = 0; i < steps && this.phase === 'playing'; i++) this.step(dt / steps);
    this.updatePowerUps(dt);
  }

  private movePaddle(dt: number, input: Input): void {
    const p = this.paddle;
    p.targetW = this.time < this.wideUntil ? PADDLE_W * 1.5 : PADDLE_W;
    const centre = p.x + p.w / 2;
    p.w += (p.targetW - p.w) * Math.min(1, dt * 10);
    let next = centre;
    if (input.pointerX !== null) next = input.pointerX;
    else next += ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * PADDLE_SPEED * dt;
    p.x = clamp(next - p.w / 2, 0, WIDTH - p.w);
  }

  private step(dt: number): void {
    const speed = this.speed;
    for (const ball of this.balls) {
      // Keep every ball at the current speed (power-ups and level changes alter it).
      const len = Math.hypot(ball.vx, ball.vy) || 1;
      ball.vx = (ball.vx / len) * speed;
      ball.vy = (ball.vy / len) * speed;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      this.collideWalls(ball);
      this.collidePaddle(ball);
      this.collideBricks(ball);
    }

    const before = this.balls.length;
    this.balls = this.balls.filter((b) => b.y - b.r < HEIGHT);
    if (this.balls.length < before && this.balls.length === 0) this.loseLife();
    if (this.phase === 'playing' && this.breakableLeft === 0) this.clearLevel();
  }

  private collideWalls(ball: Ball): void {
    let hit = false;
    if (ball.x - ball.r < 0) {
      ball.x = ball.r;
      ball.vx = Math.abs(ball.vx);
      hit = true;
    } else if (ball.x + ball.r > WIDTH) {
      ball.x = WIDTH - ball.r;
      ball.vx = -Math.abs(ball.vx);
      hit = true;
    }
    if (ball.y - ball.r < 0) {
      ball.y = ball.r;
      ball.vy = Math.abs(ball.vy);
      hit = true;
    }
    if (hit) {
      Object.assign(ball, toVel(enforceMinVertical({ x: ball.vx, y: ball.vy })));
      this.events.push({ type: 'wall' });
    }
  }

  private collidePaddle(ball: Ball): void {
    if (ball.vy <= 0) return;
    const p = this.paddle;
    const hit = circleRect(ball, p);
    if (!hit || hit.ny > 0) return; // ignore touches from below
    const offset = (ball.x - (p.x + p.w / 2)) / (p.w / 2);
    this.paddleHits++;
    const v = paddleBounce(this.speed, offset);
    ball.vx = v.x;
    ball.vy = v.y;
    ball.y = p.y - ball.r - 0.01;
    this.combo = 0;
    this.events.push({ type: 'paddle' });
  }

  private collideBricks(ball: Ball): void {
    for (const brick of this.bricks) {
      const hit = circleRect(ball, brick);
      if (!hit) continue;
      ball.x += hit.nx * hit.depth;
      ball.y += hit.ny * hit.depth;
      const v = reflect({ x: ball.vx, y: ball.vy }, hit.nx, hit.ny);
      ball.vx = v.x;
      ball.vy = v.y;
      this.damage(brick);
      return; // one brick per sub-step: avoids double reflections in corners
    }
  }

  private damage(brick: Brick): void {
    const cx = brick.x + brick.w / 2;
    const cy = brick.y + brick.h / 2;
    if (brick.kind === 'steel') {
      this.events.push({ type: 'brick', x: cx, y: cy, destroyed: false, kind: 'steel' });
      return;
    }
    brick.hp--;
    const destroyed = brick.hp <= 0;
    this.events.push({ type: 'brick', x: cx, y: cy, destroyed, kind: brick.kind });
    if (!destroyed) {
      this.score += 5;
      return;
    }
    this.combo++;
    this.score += 10 * brick.maxHp * Math.min(this.combo, 8);
    this.bricks.splice(this.bricks.indexOf(brick), 1);
    if (brick.kind === 'bonus' || this.random() < 0.08) this.dropPowerUp(cx, cy);
  }

  private dropPowerUp(x: number, y: number): void {
    const kinds: PowerKind[] = ['wide', 'multi', 'slow', 'wide', 'multi', 'life'];
    const kind = kinds[Math.floor(this.random() * kinds.length)]!;
    this.powerUps.push({ x: x - 14, y, w: 28, h: 14, kind });
  }

  private updatePowerUps(dt: number): void {
    for (const pu of this.powerUps) pu.y += 140 * dt;
    const caught = this.powerUps.filter((pu) => intersects(pu, this.paddle));
    this.powerUps = this.powerUps.filter((pu) => !caught.includes(pu) && pu.y < HEIGHT);
    for (const pu of caught) this.apply(pu);
  }

  apply(pu: Pick<PowerUp, 'kind' | 'x' | 'y'>): void {
    switch (pu.kind) {
      case 'wide':
        this.wideUntil = this.time + POWER_DURATION.wide;
        break;
      case 'slow':
        this.slowUntil = this.time + POWER_DURATION.slow;
        break;
      case 'life':
        this.lives = Math.min(this.lives + 1, 9);
        break;
      case 'multi': {
        const extra: Ball[] = [];
        for (const b of this.balls.slice(0, 4)) {
          for (const angle of [-0.35, 0.35]) {
            const cos = Math.cos(angle);
            const sin = Math.sin(angle);
            extra.push({ ...b, vx: b.vx * cos - b.vy * sin, vy: b.vx * sin + b.vy * cos });
          }
        }
        this.balls.push(...extra);
        break;
      }
    }
    this.score += 50;
    this.events.push({ type: 'power', kind: pu.kind, x: pu.x, y: pu.y });
  }

  private loseLife(): void {
    this.lives--;
    this.powerUps = [];
    this.wideUntil = this.slowUntil = 0;
    this.events.push({ type: 'lose' });
    if (this.lives <= 0) {
      this.phase = 'gameOver';
      this.events.push({ type: 'gameOver' });
      return;
    }
    this.resetBall();
    this.phase = 'serve';
  }

  private clearLevel(): void {
    this.score += 500 + this.lives * 100;
    this.balls = [];
    if (this.level + 1 >= this.levels.length) {
      this.phase = 'won';
      this.events.push({ type: 'won' });
    } else {
      this.phase = 'levelClear';
      this.events.push({ type: 'levelClear' });
    }
  }

  drainEvents(): GameEvent[] {
    return this.events.splice(0);
  }
}

const toVel = (v: { x: number; y: number }) => ({ vx: v.x, vy: v.y });

const intersects = (a: Rect, b: Rect) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
