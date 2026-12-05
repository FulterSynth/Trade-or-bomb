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
  while (parts.length) {
    const size = parts.shift()!;
    const best = place(open, size, rand);
    if (!best) {
      // No room for a home this big: the household splits in two.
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
 */
function place(open: Uint8Array, size: number, rand: () => number): HomePlan | null {
  let best: HomePlan | null = null;
  let bestScore = Infinity;
  const isOpen = (x: number, y: number) => x >= 0 && y >= 0 && x < ZONE_SIDE && y < ZONE_SIDE && open[y * ZONE_SIDE + x] === 1;
  for (let anchor = 0; anchor < ZONE_CELLS; anchor++) {
    if (!open[anchor]) continue;
    const ax = anchor % ZONE_SIDE;
    const ay = (anchor - ax) / ZONE_SIDE;
    for (const [w, h] of SHAPES[size]) {
      const cells = footprint(anchor, w, h);
      if (!cells || cells.some((i) => !open[i])) continue;
      const inside = (x: number, y: number) => x >= ax && x < ax + w && y >= ay && y < ay + h;
      // The cells round it: how many are not open (snug), and how many open ones it would leave alone.
      let snug = 0;
      let lonely = 0;
      const around: [number, number][] = [];
      for (let x = ax; x < ax + w; x++) around.push([x, ay - 1], [x, ay + h]);
      for (let y = ay; y < ay + h; y++) around.push([ax - 1, y], [ax + w, y]);
      for (const [x, y] of around) {
        if (!isOpen(x, y)) {
          snug++;
          continue;
        }
        const alone = [
          [x + 1, y],
          [x - 1, y],
          [x, y + 1],
          [x, y - 1],
        ].every(([nx, ny]) => inside(nx, ny) || !isOpen(nx, ny));
        if (alone) lonely++;
      }
      const dx = ax - TERRITORY_RADIUS + w / 2 - 0.5;
      const dy = ay - TERRITORY_RADIUS + h / 2 - 0.5;
      const score = Math.hypot(dx, dy) + 0.9 * lonely - 0.12 * snug + 0.35 * rand();
      if (score < bestScore) {
        bestScore = score;
        best = { anchor, w, h };
      }
    }
  }
  return best;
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
