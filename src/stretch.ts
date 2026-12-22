import { WORK_MAX } from './zones';

// Stretching a working building out while it is being placed: it starts as
// one cell (or as it was put down), a drag pulls the side it goes towards,
// and that side stops where the building cannot go on.

/** Sides, in the order of doors: north, east, south, west. */
const [N, E, S, W] = [0, 1, 2, 3];

/** Cells from `x0`, `y0` to `x1`, `y1`, both ends in, counted from the cell the drag began on. */
export interface Span {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** A side being pulled, and the last cell it can be pulled to. */
export interface Limit {
  side: number;
  at: number;
}

/** Which side a pull along one axis takes: `lo`..`hi` the building's cells, the drag from 0 to `to`. True the far one, false the near one, null neither. */
function pulled(lo: number, hi: number, to: number): boolean | null {
  if (to > 0) return hi === 0 || to > hi ? true : lo === 0 ? false : null;
  if (to < 0) return lo === 0 || to < lo ? false : hi === 0 ? true : null;
  return null;
}

/**
 * The building `from` (it takes in the cell the drag began on, 0, 0) with
 * the drag now at (tx, ty): a drag past a side pulls that side out, one
 * that began at a side and goes inwards pushes it in. It grows only over
 * cells that are `ok`, WORK_MAX each way at most. With it, how far each side
 * being pulled can go.
 */
export function stretch(from: Span, tx: number, ty: number, ok: (x: number, y: number) => boolean): { span: Span; limits: Limit[] } {
  const s = { ...from };
  const clear = (x0: number, y0: number, x1: number, y1: number) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (!ok(x, y)) return false;
    return true;
  };
  const reach = (side: number): number => {
    if (side === E) {
      let x = from.x1;
      while (x + 1 - s.x0 < WORK_MAX && clear(x + 1, s.y0, x + 1, s.y1)) x++;
      return x;
    }
    if (side === W) {
      let x = from.x0;
      while (s.x1 - (x - 1) < WORK_MAX && clear(x - 1, s.y0, x - 1, s.y1)) x--;
      return x;
    }
    if (side === S) {
      let y = from.y1;
      while (y + 1 - s.y0 < WORK_MAX && clear(s.x0, y + 1, s.x1, y + 1)) y++;
      return y;
    }
    let y = from.y0;
    while (s.y1 - (y - 1) < WORK_MAX && clear(s.x0, y - 1, s.x1, y - 1)) y--;
    return y;
  };
  const sides: number[] = [];
  const across = pulled(from.x0, from.x1, tx);
  if (across !== null) {
    sides.push(across ? E : W);
    if (across) s.x1 = Math.max(s.x0, Math.min(tx, reach(E)));
    else s.x0 = Math.min(s.x1, Math.max(tx, reach(W)));
  }
  const down = pulled(from.y0, from.y1, ty);
  if (down !== null) {
    sides.push(down ? S : N);
    if (down) s.y1 = Math.max(s.y0, Math.min(ty, reach(S)));
    else s.y0 = Math.min(s.y1, Math.max(ty, reach(N)));
  }
  return { span: s, limits: sides.map((side) => ({ side, at: reach(side) })) };
}
