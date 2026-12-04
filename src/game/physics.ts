export interface Vec {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Circle {
  x: number;
  y: number;
  r: number;
}

export interface Hit {
  /** Unit normal pointing from the rectangle towards the circle. */
  nx: number;
  ny: number;
  /** How far the circle overlaps the rectangle along the normal. */
  depth: number;
}

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * Circle vs axis-aligned rectangle. Uses the closest point on the rectangle; when the centre is inside the
 * rectangle (fast ball, deep overlap) it pushes out along the axis of least penetration.
 */
export function circleRect(c: Circle, r: Rect): Hit | null {
  const px = clamp(c.x, r.x, r.x + r.w);
  const py = clamp(c.y, r.y, r.y + r.h);
  const dx = c.x - px;
  const dy = c.y - py;
  const d2 = dx * dx + dy * dy;
  if (d2 > c.r * c.r) return null;
  if (d2 > 1e-9) {
    const d = Math.sqrt(d2);
    return { nx: dx / d, ny: dy / d, depth: c.r - d };
  }
  // Centre inside the rectangle.
  const left = c.x - r.x;
  const right = r.x + r.w - c.x;
  const top = c.y - r.y;
  const bottom = r.y + r.h - c.y;
  const m = Math.min(left, right, top, bottom);
  if (m === left) return { nx: -1, ny: 0, depth: left + c.r };
  if (m === right) return { nx: 1, ny: 0, depth: right + c.r };
  if (m === top) return { nx: 0, ny: -1, depth: top + c.r };
  return { nx: 0, ny: 1, depth: bottom + c.r };
}

/** Reflects a velocity off a surface with normal n, only if moving into it (prevents double bounces). */
export function reflect(v: Vec, nx: number, ny: number): Vec {
  const dot = v.x * nx + v.y * ny;
  if (dot >= 0) return v;
  return { x: v.x - 2 * dot * nx, y: v.y - 2 * dot * ny };
}

/** Max angle from vertical when the ball leaves the paddle's edge. */
export const MAX_BOUNCE = (60 * Math.PI) / 180;

/**
 * Classic breakout control: where the ball hits the paddle sets the outgoing angle,
 * so the player can aim. offset is -1 (left edge) … 1 (right edge).
 */
export function paddleBounce(speed: number, offset: number): Vec {
  const a = clamp(offset, -1, 1) * MAX_BOUNCE;
  return { x: speed * Math.sin(a), y: -speed * Math.cos(a) };
}

/** Prevents near-horizontal trajectories that would make the ball bounce between walls forever. */
export function enforceMinVertical(v: Vec, minRatio = 0.25): Vec {
  const speed = Math.hypot(v.x, v.y);
  if (Math.abs(v.y) >= speed * minRatio) return v;
  const vy = Math.sign(v.y || -1) * speed * minRatio;
  const vx = Math.sign(v.x || 1) * Math.sqrt(speed * speed - vy * vy);
  return { x: vx, y: vy };
}
