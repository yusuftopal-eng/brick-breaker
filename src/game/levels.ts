export type BrickKind = 'normal' | 'steel' | 'bonus';

export interface BrickSpec {
  col: number;
  row: number;
  hp: number;
  kind: BrickKind;
}

/**
 * Levels are drawn as text: `1`–`3` hit points, `#` indestructible steel, `*` bonus brick that drops a power-up,
 * `.` or space for empty. Every row must be COLS wide.
 */
export const COLS = 10;

export const LEVELS: string[][] = [
  ['..........', '1111111111', '1111111111', '1111111111', '1111111111', '..........', '..*....*..'],
  ['2222222222', '1111111111', '1*11111*11', '1111111111', '..........', '2222222222'],
  ['3.3.3.3.3.', '.2.2.2.2.2', '1*1111*111', '##.####.##', '1111111111', '2222222222'],
  ['....33....', '...2222...', '..111111..', '.1*1111*1.', '..111111..', '...2222...', '....##....'],
  ['#1#1#1#1#1', '1212121212', '2*2222*222', '3333333333', '1111111111', '#........#', '..*....*..'],
];

export function parseLevel(rows: string[]): BrickSpec[] {
  const bricks: BrickSpec[] = [];
  rows.forEach((line, row) => {
    if (line.length !== COLS) throw new Error(`row ${row} must be ${COLS} characters, got ${line.length}`);
    [...line].forEach((ch, col) => {
      if (ch === '.' || ch === ' ') return;
      if (ch === '#') bricks.push({ col, row, hp: Infinity, kind: 'steel' });
      else if (ch === '*') bricks.push({ col, row, hp: 1, kind: 'bonus' });
      else if (/[1-3]/.test(ch)) bricks.push({ col, row, hp: Number(ch), kind: 'normal' });
      else throw new Error(`unknown brick '${ch}' at row ${row}, col ${col}`);
    });
  });
  if (!bricks.some((b) => b.kind !== 'steel')) throw new Error('level has nothing to break');
  return bricks;
}
