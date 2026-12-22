import { TERRITORY_RADIUS } from './config';
import { footprint, ZONE_CELLS, ZONE_SIDE } from './zones';

// Where builders put up homes. Everyone needs a bed under a roof, one cell
// of home a person. Homes are 1 × 1, 2 × 1 or 1 × 2, or 2 × 2 cells, and
// people want the big ones: a 2 × 2 goes up wherever one fits, on the
// residential plots near the town hall, and smaller ones only fill what is
// left between them.

/** A home to build: its north-west cell and its size in cells. */
export interface HomePlan {
  anchor: number;
  w: number;
  h: number;
}

/** The shapes of a home for 1, 2 or 4 people. */
const SHAPES: Record<number, [number, number][]> = {
  1: [[1, 1]],
  2: [
    [2, 1],
    [1, 2],
  ],
  4: [[2, 2]],
};

/** A shape of home, and how far from the town hall it stands by its north-west cell. */
interface Shape {
  w: number;
  h: number;
  far: Float64Array;
}

/** The shapes of a home for each number of people, with how far each would stand (worked out once: every place is weighed over and over, see place). */
const SHAPED: Record<number, Shape[]> = Object.fromEntries(
  Object.entries(SHAPES).map(([size, shapes]) => [
    size,
    shapes.map(([w, h]) => {
      const far = new Float64Array(ZONE_CELLS);
      for (let anchor = 0; anchor < ZONE_CELLS; anchor++) {
        const ax = anchor % ZONE_SIDE;
        const ay = (anchor - ax) / ZONE_SIDE;
        const dx = ax - TERRITORY_RADIUS + w / 2 - 0.5;
        const dy = ay - TERRITORY_RADIUS + h / 2 - 0.5;
        far[anchor] = Math.hypot(dx, dy);
      }
      return { w, h, far };
    }),
  ]),
);

/** The sizes of homes, in people, the biggest first: the order they are planned in. */
const SIZES = [4, 2, 1];

/** How much further from the town hall (cells) a 2 × 2 home goes to leave room for one more place for another. */
const BIG_ROOM = 1;

/**
 * Homes for `need` more people on the free residential plots (`free`: 1 per
 * open plot), near the town hall: as many of 2 × 2 as fit while anyone still
 * has none, and smaller ones only where no bigger one fits. The last may
 * have beds to spare, for the children to come. `seed` makes towns differ,
 * and a town always plans the same homes on the same plots.
 */
export function planHomes(free: Uint8Array, need: number, seed: number): HomePlan[] {
  const rand = random(seed);
  const open = free.slice();
  const plans: HomePlan[] = [];
  let left = need;
  for (const size of SIZES) {
    while (left > 0) {
      const best = place(open, size, rand);
      if (!best) break;
      for (const i of footprint(best.anchor, best.w, best.h)!) open[i] = 0;
      plans.push(best);
      left -= size;
    }
  }
  return plans;
}

/**
 * The best place for a home for `size` people: near the town hall, snug
 * against the edges of the zone and the other homes, and leaving no lone
 * plot that only the smallest home would fit on; a 2 × 2 also where it takes
 * the fewest places from other ones. Null when it fits nowhere.
 * (Every place is weighed for every home, so this makes nothing it
 * can do without: big towns plan homes over and over, see offline.ts.)
 */
function place(open: Uint8Array, size: number, rand: () => number): HomePlan | null {
  const shapes = SHAPED[size];
  let best: HomePlan | null = null;
  let bestScore = Infinity;
  for (let anchor = 0; anchor < ZONE_CELLS; anchor++) {
    if (!open[anchor]) continue;
    const ax = anchor % ZONE_SIDE;
    const ay = (anchor - ax) / ZONE_SIDE;
    for (const { w, h, far } of shapes) {
      if (ax + w > ZONE_SIDE || ay + h > ZONE_SIDE || !allOpen(open, anchor, w, h)) continue;
      // The cells round it: how many are not open (snug), and how many open ones it would leave alone.
      let snug = 0;
      let lonely = 0;
      for (let k = 0; k < 2 * (w + h); k++) {
        const x = k < 2 * w ? ax + (k >> 1) : k % 2 ? ax + w : ax - 1;
        const y = k < 2 * w ? (k % 2 ? ay + h : ay - 1) : ay + ((k - 2 * w) >> 1);
        if (!isOpen(open, x, y)) snug++;
        else if (alone(open, x, y, ax, ay, w, h)) lonely++;
      }
      let score = far[anchor] + 0.9 * lonely - 0.12 * snug + 0.35 * rand();
      if (size === 4) score += BIG_ROOM * bigPlaces(open, ax, ay);
      if (score < bestScore) {
        bestScore = score;
        best = { anchor, w, h };
      }
    }
  }
  return best;
}

/** How many places for a 2 × 2 home one at (ax, ay) takes: those that share a cell with it, its own among them. */
function bigPlaces(open: Uint8Array, ax: number, ay: number): number {
  let n = 0;
  for (let y = Math.max(0, ay - 1); y <= Math.min(ZONE_SIDE - 2, ay + 1); y++) {
    for (let x = Math.max(0, ax - 1); x <= Math.min(ZONE_SIDE - 2, ax + 1); x++) if (allOpen(open, y * ZONE_SIDE + x, 2, 2)) n++;
  }
  return n;
}

/** Whether cell (x, y) of the square is an open plot. */
function isOpen(open: Uint8Array, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < ZONE_SIDE && y < ZONE_SIDE && open[y * ZONE_SIDE + x] === 1;
}

/** Whether all `w` × `h` cells from `anchor` are open plots (they lie within the square). */
function allOpen(open: Uint8Array, anchor: number, w: number, h: number): boolean {
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (!open[anchor + r * ZONE_SIDE + c]) return false;
  return true;
}

/** Whether the open plot (x, y) would be left alone by a home of `w` × `h` cells from (ax, ay): none of its neighbours open but those under the home. */
function alone(open: Uint8Array, x: number, y: number, ax: number, ay: number, w: number, h: number): boolean {
  return !beside(open, x + 1, y, ax, ay, w, h) && !beside(open, x - 1, y, ax, ay, w, h) && !beside(open, x, y + 1, ax, ay, w, h) && !beside(open, x, y - 1, ax, ay, w, h);
}

/** Whether cell (x, y) is an open plot not under a home of `w` × `h` cells from (ax, ay). */
function beside(open: Uint8Array, x: number, y: number, ax: number, ay: number, w: number, h: number): boolean {
  return !(x >= ax && x < ax + w && y >= ay && y < ay + h) && isOpen(open, x, y);
}

/** Small fast random numbers from a seed (mulberry32). */
export function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
