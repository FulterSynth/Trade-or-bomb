import { TERRITORY_RADIUS } from './config';
import { footprint, ZONE_CELLS, ZONE_SIDE } from './zones';

// Where builders put up homes. Everyone needs a bed under a roof, one cell
// of home a person, and people live together in households of one, two or
// four: each household gets a home of its own size, 1 × 1, 2 × 1 or 1 × 2,
// or 2 × 2 cells, on the residential plots nearest the town hall where it
// fits best. A household that finds no room for its home splits up into
// smaller ones.

/** A home to build: its north-west cell and its size in cells. */
export interface HomePlan {
  anchor: number;
  w: number;
  h: number;
}

/** The shapes of a home for a household of 1, 2 or 4 people. */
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

/** The shapes of a home for each size of household, with how far each would stand (worked out once: every place is weighed over and over, see place). */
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

/** How likely each household size is, the bigger ones first. */
const SIZES: [number, number][] = [
  [4, 1],
  [2, 1.6],
  [1, 0.9],
];

/**
 * Homes for `need` more people on the free residential plots (`free`: 1 per
 * open plot), nearest the town hall. `seed` decides how people pair up, so a
 * town always plans the same homes on the same plots.
 */
export function planHomes(free: Uint8Array, need: number, seed: number): HomePlan[] {
  const rand = random(seed);
  const parts = households(need, rand);
  const open = free.slice();
  const plans: HomePlan[] = [];
  /** The smallest home found not to fit: none as big fits later either, as plots are only ever taken. */
  let tooBig = Infinity;
  while (parts.length) {
    const size = parts.shift()!;
    const best = size < tooBig ? place(open, size, rand) : null;
    if (!best) {
      // No room for a home this big: the household splits in two.
      tooBig = Math.min(tooBig, size);
      if (size > 1) parts.unshift(size / 2, size / 2);
      else break;
      continue;
    }
    for (const i of footprint(best.anchor, best.w, best.h)!) open[i] = 0;
    plans.push(best);
  }
  return plans;
}

/** Splits `need` people into households of 4, 2 and 1, the biggest first. */
export function households(need: number, rand: () => number): number[] {
  const out: number[] = [];
  let left = Math.max(0, Math.floor(need));
  while (left > 0) {
    const options = SIZES.filter(([size]) => size <= left);
    let pick = rand() * options.reduce((sum, [, weight]) => sum + weight, 0);
    let size = options[options.length - 1][0];
    for (const [s, weight] of options) {
      pick -= weight;
      if (pick < 0) {
        size = s;
        break;
      }
    }
    out.push(size);
    left -= size;
  }
  return out.sort((a, b) => b - a);
}

/**
 * The best place for a home for `size` people: near the town hall, snug
 * against the edges of the zone and the other homes, and leaving no lone
 * plot that only the smallest home would fit on. Null when it fits nowhere.
 * (Every place is weighed for every household, so this makes nothing it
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
      const score = far[anchor] + 0.9 * lonely - 0.12 * snug + 0.35 * rand();
      if (score < bestScore) {
        bestScore = score;
        best = { anchor, w, h };
      }
    }
  }
  return best;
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
