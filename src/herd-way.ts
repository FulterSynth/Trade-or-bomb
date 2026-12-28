import { bedsOf, flockOf, type Herd, HERD_LEG, LEG, spotIn, wander } from './animals';
import type { Point } from './buildings';
import { cellIndex, underHall } from './routes';
import { hash, unit } from './trees';
import { FEEDER, layoutOf, PASTURE, type ZoneGrid } from './zones';

// Wild herds go round what countries build. In the open an animal is where
// `wander` has it; by a building, a hall or a fenced pasture it goes from
// one place to the next round them instead, and rests only on free ground.
// It is reckoned from the time and from what stands there alone, so it is the
// same in every browser that sees the same buildings, and for the people who
// come to catch one (people.ts).

/** How far round its cell a herd may be (cells). */
export const YARD = 6;
const SIDE = 2 * YARD + 1;
/** How far from a wall's cell one stops, and how far from it one keeps going by. */
const OFF = 0.3;
const PAST = 0.22;
/** Seconds a cell of the way takes them. */
const UNHURRIED = 2;
/** The most of the time between two places they are on the way, and the least. */
const LONGEST = 0.95;
const SHORTEST = 0.4;
/** How many other places one looks for where the one it meant to go to is taken. */
const TRIES = 8;

const at = (c: number, r: number) => (Math.abs(c) > YARD || Math.abs(r) > YARD ? -1 : (r + YARD) * SIDE + c + YARD);
const cellOf = (n: number): Point => [(n % SIDE) - YARD, Math.floor(n / SIDE) - YARD];

/** The ground round a herd that it comes to from its cell. Places on it are from the middle of that cell. */
export interface Yard {
  key: string;
  free: Uint8Array;
  walks: Map<number, Walk>;
}
/** The way one is on: which it is, its corners, and how long it is. */
interface Walk {
  n: number;
  way: Point[];
  long: number;
  asleep: boolean;
}

const yards = new Map<string, Yard>();

/** Tells whether something animals do not walk through stands on a cell of a country (from its hall's cell). */
export function standingIn(zones: ZoneGrid | null | undefined): (dc: number, dr: number) => boolean {
  const { at, buildings } = layoutOf(zones);
  return (dc, dr) => {
    if (underHall(dc, dr)) return true;
    const i = cellIndex(dc, dr);
    if (i < 0 || !zones) return false;
    return zones[i] === PASTURE || zones[i] === FEEDER || (at[i] >= 0 && !buildings[at[i]].planned);
  };
}

/** The yard of a herd, by what stands on the cells round it and which are of its own land (both from its cell); null when nothing stands there. */
export function yardOf(herd: Pick<Herd, 'sx' | 'sy'>, stands: (dc: number, dr: number) => boolean, ownLand: (dc: number, dr: number) => boolean): Yard | null {
  let built = '';
  for (let n = 0; n < SIDE * SIDE; n++) if (stands(...cellOf(n))) built += `${n},`;
  if (!built) return null;
  const key = `${herd.sx}/${herd.sy}/${built}`;
  let yard = yards.get(key);
  if (yard) return yard;
  const taken = new Set(built.split(',').slice(0, -1).map(Number));
  const free = new Uint8Array(SIDE * SIDE);
  const next = [at(0, 0)];
  free[next[0]] = 1;
  for (let n = next.pop(); n !== undefined; n = next.pop()) {
    const [c, r] = cellOf(n);
    for (const [x, y] of [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]]) {
      const to = at(x, y);
      if (to < 0 || free[to] || taken.has(to) || !ownLand(x, y)) continue;
      free[to] = 1;
      next.push(to);
    }
  }
  if (yards.size > 100) yards.clear();
  yards.set(key, (yard = { key, free, walks: new Map() }));
  return yard;
}

const isFree = (yard: Yard, c: number, r: number) => {
  const n = at(c, r);
  return n >= 0 && yard.free[n] === 1;
};
const cellAt = ([x, y]: Point): Point => [Math.floor(x + 0.5), Math.floor(y + 0.5)];

/** A place on a cell, not too near what stands beside it. */
function onCell(yard: Yard, c: number, r: number, [x, y]: Point): Point {
  const room = (dc: number, dr: number) => (isFree(yard, c + dc, r + dr) ? 0.499 : 0.5 - OFF);
  let [px, py] = [Math.max(c - room(-1, 0), Math.min(c + room(1, 0), x)), Math.max(r - room(0, -1), Math.min(r + room(0, 1), y))];
  // Nor to a corner that stands out.
  const [dc, dr] = [px < c ? -1 : 1, py < r ? -1 : 1];
  const [ax, ay] = [0.5 - Math.abs(px - c), 0.5 - Math.abs(py - r)];
  if (!isFree(yard, c + dc, r + dr) && ax < OFF && ay < OFF) {
    if (ax > ay) px = c + dc * (0.5 - OFF);
    else py = r + dr * (0.5 - OFF);
  }
  return [px, py];
}
/** The free place nearest to one. */
function nearest(yard: Yard, to: Point): Point {
  const [c, r] = cellAt(to);
  if (isFree(yard, c, r)) return onCell(yard, c, r, to);
  let best: Point = [0, 0];
  let near = Infinity;
  for (let n = 0; n < yard.free.length; n++) {
    if (!yard.free[n]) continue;
    const spot = onCell(yard, ...cellOf(n), to);
    const d = Math.hypot(spot[0] - to[0], spot[1] - to[1]);
    if (d < near) [near, best] = [d, spot];
  }
  return best;
}

/** Whether one can go straight from a place to another. */
function straight(yard: Yard, [ax, ay]: Point, [bx, by]: Point): boolean {
  const steps = Math.ceil(Math.hypot(bx - ax, by - ay) / 0.1);
  for (let n = 0; n <= steps; n++) {
    const [x, y] = [ax + ((bx - ax) * n) / (steps || 1), ay + ((by - ay) * n) / (steps || 1)];
    for (const dx of [-PAST, PAST]) for (const dy of [-PAST, PAST]) if (!isFree(yard, ...cellAt([x + dx, y + dy]))) return false;
  }
  return true;
}

/** The way from a place to another round what stands between: its corners, from the first place to the last. */
export function wayRound(yard: Yard, from: Point, to: Point): Point[] {
  if (straight(yard, from, to)) return [from, to];
  const [start, goal] = [at(...cellAt(from)), at(...cellAt(to))];
  if (start < 0 || goal < 0 || !yard.free[start] || !yard.free[goal]) return [from, to];
  // Back from the goal: how far each cell is from it.
  const far = new Float64Array(SIDE * SIDE).fill(Infinity);
  const next = new Int16Array(SIDE * SIDE).fill(-1);
  far[goal] = 0;
  const open = [goal];
  while (open.length) {
    let first = 0;
    for (let k = 1; k < open.length; k++) if (far[open[k]] < far[open[first]]) first = k;
    const n = open.splice(first, 1)[0];
    if (n === start) break;
    const [c, r] = cellOf(n);
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if ((!dc && !dr) || !isFree(yard, c + dc, r + dr) || !isFree(yard, c + dc, r) || !isFree(yard, c, r + dr)) continue;
        const m = at(c + dc, r + dr);
        const d = far[n] + Math.hypot(dc, dr);
        if (d >= far[m] - 1e-9) continue;
        if (far[m] === Infinity) open.push(m);
        far[m] = d;
        next[m] = n;
      }
    }
  }
  const all: Point[] = [from];
  for (let n = start; n >= 0; n = next[n]) all.push(cellOf(n));
  all.push(to);
  // Straight on wherever nothing is in the way.
  const way: Point[] = [from];
  for (let k = 0; k < all.length - 1; ) {
    let far = all.length - 1;
    while (far > k + 1 && !straight(yard, all[k], all[far])) far--;
    way.push(all[far]);
    k = far;
  }
  return way;
}

/**
 * Where the k-th animal of a herd is at a moment, as `wander` has it, but
 * round what stands in its `yard` (none: as in the open). `restOf`: how far
 * they have settled for the night at a moment (see restAt).
 */
export function roam(herd: Pick<Herd, 'sx' | 'sy' | 'size'>, k: number, seconds: number, reach: number, restOf: (seconds: number) => number, yard: Yard | null): { x: number; y: number; turn: number } {
  const { sx, sy, size } = herd;
  if (!yard) return wander(sx, sy, k, seconds, reach, restOf(seconds), size);
  const own = hash(sx, sy, 5000 + k);
  const flock = flockOf(size, reach);
  const late = (unit(hash(sx, sy, 40)) * HERD_LEG + unit(own) * LEG) % HERD_LEG;
  const t = seconds + late;
  const n = Math.floor(t / LEG);
  let walk = yard.walks.get(k);
  if (walk?.n !== n) {
    const asleep = (m: number) => restOf(m * LEG - late) >= 0.5;
    // Its place among the others, by the middle of the herd; another where that is taken.
    const by = (middle: Point, [x, y]: Point, seed: number): Point => {
      for (let turn = 0; turn < TRIES; turn++) {
        const to: Point = [middle[0] + x, middle[1] + y];
        if (isFree(yard, ...cellAt(to))) return nearest(yard, to);
        [x, y] = spotIn(own, seed, turn, flock);
      }
      return nearest(yard, [middle[0] + x, middle[1] + y]);
    };
    const place = (m: number): Point => {
      if (asleep(m)) return by(nearest(yard, spotIn(sx, sy, 4500, reach * 0.6)), bedsOf(sx, sy, Math.max(size, k + 1), flock)[k], 29);
      const legs = Math.floor((m * LEG) / HERD_LEG);
      return by(nearest(yard, spotIn(sx, sy, 4000, reach, legs)), spotIn(sx, sy, 6000 + k, flock, m), m);
    };
    const way = wayRound(yard, place(n), place(n + 1));
    let long = 0;
    for (let i = 1; i < way.length; i++) long += Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]);
    yard.walks.set(k, (walk = { n, way, long, asleep: asleep(n + 1) }));
  }
  const { way, long } = walk;
  const share = Math.max(SHORTEST, Math.min(LONGEST, (long * UNHURRIED) / LEG));
  const s = Math.min(1, (t / LEG - n) / share);
  const last = way[way.length - 1];
  if (s >= 1 || long < 0.05) return { x: last[0], y: last[1], turn: unit(walk.asleep ? hash(own, 1, 29) : hash(own, n, 2)) * Math.PI * 2 };
  let left = s * s * (3 - 2 * s) * long;
  for (let i = 1; ; i++) {
    const [a, b] = [way[i - 1], way[i]];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (left <= d || i === way.length - 1) {
      const g = d ? Math.min(1, left / d) : 1;
      return { x: a[0] + (b[0] - a[0]) * g, y: a[1] + (b[1] - a[1]) * g, turn: Math.atan2(b[1] - a[1], b[0] - a[0]) };
    }
    left -= d;
  }
}
