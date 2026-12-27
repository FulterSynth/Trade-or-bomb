// Where the buttons beside the picked cell (or animal) go on the screen: next
// to it, and off the buttons that are always there. On a phone those take much
// of the edges, and one lying on another cannot be tapped.

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Space (pixels) kept to the picked cell, and to the edges of the screen. */
const GAP = 8;

const shared = (a: Box, b: Box): number => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/**
 * The top left corner of a `w` x `h` bar beside `at`: right of it, else left,
 * under or over it, the first of these on the screen that covers none of
 * `taken`; with no such place the one that covers least.
 */
export function barSpot(at: Box, w: number, h: number, screen: { width: number; height: number }, taken: readonly Box[]): { x: number; y: number } {
  const [midX, midY] = [at.x + (at.w - w) / 2, at.y + (at.h - h) / 2];
  const places = [
    [at.x + at.w + GAP, midY],
    [at.x - GAP - w, midY],
    [midX, at.y + at.h + GAP],
    [midX, at.y - GAP - h],
  ];
  let best = { x: 0, y: 0 };
  let bestCost = Infinity;
  for (const [px, py] of places) {
    const x = Math.min(screen.width - w - GAP, Math.max(GAP, px));
    const y = Math.min(screen.height - h - GAP, Math.max(GAP, py));
    const bar = { x, y, w, h };
    // Pushed back onto the screen it may lie on the cell itself.
    const cost = taken.reduce((n, box) => n + shared(bar, box), 0) + shared(bar, at);
    if (cost < bestCost) [best, bestCost] = [{ x, y }, cost];
    if (!cost) break;
  }
  return best;
}
