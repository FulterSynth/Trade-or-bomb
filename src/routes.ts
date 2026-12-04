import { HALL_SIZE, TERRITORY_R2, TERRITORY_RADIUS } from './config';
import { COMMERCIAL, HOME, ROAD, ROAD_PLAN, ZONE_CELLS, ZONE_SIDE, type ZoneGrid } from './zones';

// Ways across a country: what each cell of the square around a town hall is
// like to walk or drive on, the cheapest way between two cells, and turning
// a walk from cell to cell into a natural line. Positions are in cells,
// relative to the north-west corner of the hall's centre cell; cell (dc, dr)
// spans [dc, dc + 1] × [dr, dr + 1].

export type Point = [number, number];

const R = TERRITORY_RADIUS;
const HALF = (HALL_SIZE - 1) / 2;

/** Index of the cell (dc, dr) in a hall's square; -1 outside it. */
export const cellIndex = (dc: number, dr: number) => (Math.abs(dc) > R || Math.abs(dr) > R ? -1 : (dr + R) * ZONE_SIDE + dc + R);
/** The cell (dc, dr) of an index. */
export const cellAt = (i: number): Point => [(i % ZONE_SIDE) - R, Math.floor(i / ZONE_SIDE) - R];
/** The middle of a cell. */
export const middle = (i: number): Point => {
  const [dc, dr] = cellAt(i);
  return [dc + 0.5, dr + 0.5];
};
/** The cell a point is on, or -1 outside the square. */
export const cellOfPoint = (x: number, y: number) => cellIndex(Math.floor(x), Math.floor(y));

/** Whether a cell lies under the town hall. */
export const underHall = (dc: number, dr: number) => Math.abs(dc) <= HALF && Math.abs(dr) <= HALF;

/** The cell in front of the town hall's door, in the middle of its south side. */
export const DOOR_CELL = cellIndex(0, HALF + 1);
/** Where people go in and out of the town hall: its door, on the south edge. */
export const DOOR: Point = [0.5, HALF + 1.06];

/** Cost of crossing a cell on foot: roads are much the easiest way, buildings are walked round when it is not far. */
export const COST_ROAD = 2;
const COST_PLAN = 5;
const COST_LAND = 6;
const COST_SLOPE = 9;
const COST_BUILT = 12;

/** What the ground of a country is like. */
export interface Ground {
  /** Per cell: 0 no way on foot, otherwise how hard it is to cross. */
  cost: Uint8Array;
  /** Per cell: 1 where a car can drive (flat land, roads; no buildings in its way). */
  drive: Uint8Array;
}

/**
 * The ground of the square around a hall: `zones` says what stands where,
 * `code` what the land is (0 water, 1–3 flat land, 4–6 mountains).
 */
export function groundOf(hall: { col: number; row: number }, zones: ZoneGrid | null, code: (col: number, row: number) => number): Ground {
  const cost = new Uint8Array(ZONE_CELLS);
  const drive = new Uint8Array(ZONE_CELLS);
  for (let i = 0; i < ZONE_CELLS; i++) {
    const [dc, dr] = cellAt(i);
    if (dc * dc + dr * dr > TERRITORY_R2 || underHall(dc, dr)) continue;
    const zone = zones ? zones[i] : 0;
    const land = code(hall.col + dc, hall.row + dr);
    const flat = land >= 1 && land <= 3;
    if (zone === ROAD) {
      cost[i] = COST_ROAD;
      drive[i] = 1;
    } else if (zone === ROAD_PLAN) {
      // Builders have to get onto planned road, even up a mountain.
      cost[i] = flat ? COST_PLAN : COST_SLOPE;
      drive[i] = flat ? 1 : 0;
    } else if (flat) {
      const built = zone === HOME || zone === COMMERCIAL;
      cost[i] = built ? COST_BUILT : COST_LAND;
      // Plain residential plots are open land until a home stands on them.
      drive[i] = built ? 0 : 1;
    }
  }
  return { cost, drive };
}

/** Distances from one cell to every other over `cost` (Dijkstra, eight ways), and the way back. */
export function spread(cost: Uint8Array, from: number, to = -1): { dist: Float32Array; prev: Int16Array } {
  const dist = new Float32Array(ZONE_CELLS).fill(Infinity);
  const prev = new Int16Array(ZONE_CELLS).fill(-1);
  if (from < 0 || !cost[from]) return { dist, prev };
  const heap = new Heap();
  dist[from] = 0;
  heap.push(from, 0);
  while (heap.size) {
    const [i, d] = heap.pop();
    if (d > dist[i]) continue;
    if (i === to) break;
    const x = i % ZONE_SIDE;
    const y = (i - x) / ZONE_SIDE;
    for (let k = 0; k < 8; k++) {
      const sx = STEP_X[k];
      const sy = STEP_Y[k];
      const nx = x + sx;
      const ny = y + sy;
      if (nx < 0 || ny < 0 || nx >= ZONE_SIDE || ny >= ZONE_SIDE) continue;
      const j = ny * ZONE_SIDE + nx;
      if (!cost[j]) continue;
      // No cutting corners past water, mountains or the town hall.
      if (sx && sy && (!cost[y * ZONE_SIDE + nx] || !cost[ny * ZONE_SIDE + x])) continue;
      const nd = d + (STEP_W[k] * (cost[i] + cost[j])) / 2;
      if (nd < dist[j]) {
        dist[j] = nd;
        prev[j] = i;
        heap.push(j, nd);
      }
    }
  }
  return { dist, prev };
}

const STEP_X = [1, -1, 0, 0, 1, 1, -1, -1];
const STEP_Y = [0, 0, 1, -1, 1, -1, 1, -1];
const STEP_W = [10, 10, 10, 10, 14, 14, 14, 14];

/** The cells from `to` back to the start of a `spread`, or null if it cannot be reached. */
export function wayBack(prev: Int16Array, dist: Float32Array, to: number): number[] | null {
  if (to < 0 || dist[to] === Infinity) return null;
  const cells: number[] = [];
  for (let i = to; i !== -1; i = prev[i]) cells.push(i);
  return cells;
}

/** The cheapest way from one cell to another, as the cells along it, or null. */
export function route(cost: Uint8Array, from: number, to: number): number[] | null {
  const { dist, prev } = spread(cost, from, to);
  const back = wayBack(prev, dist, to);
  return back && back.reverse();
}

/**
 * Turns a walk from cell to cell into a natural one: along a road it keeps to
 * the middle of the road, across open land it heads straight for the next
 * place it can see instead of zigzagging from cell to cell.
 */
export function smooth(cost: Uint8Array, cells: number[]): Point[] {
  const onRoad = (i: number) => cost[i] === COST_ROAD;
  const out: Point[] = [middle(cells[0])];
  let i = 0;
  while (i < cells.length - 1) {
    let j = i + 1;
    if (!(onRoad(cells[i]) && onRoad(cells[i + 1]))) {
      // Off the road: as far ahead as it is clear in a straight line.
      for (let k = Math.min(cells.length - 1, i + 24); k > i + 1; k--) {
        let offRoad = true;
        for (let m = i + 1; m < k && offRoad; m++) offRoad = !onRoad(cells[m]);
        if (offRoad && clear(cost, middle(cells[i]), middle(cells[k]), cells[i], cells[k])) {
          j = k;
          break;
        }
      }
    } else {
      // On the road: on to where it turns.
      const [x0, y0] = cellAt(cells[i]);
      const [x1, y1] = cellAt(cells[i + 1]);
      const dx = x1 - x0;
      const dy = y1 - y0;
      while (j < cells.length - 1 && onRoad(cells[j + 1])) {
        const [a, b] = cellAt(cells[j]);
        const [c, d] = cellAt(cells[j + 1]);
        if (c - a !== dx || d - b !== dy) break;
        j++;
      }
    }
    out.push(middle(cells[j]));
    i = j;
  }
  return out;
}

/** Whether the straight line between two points only crosses open land (or the cells at its ends). */
export function clear(
  cost: Uint8Array,
  a: Point,
  b: Point,
  startCell: number,
  endCell: number,
  open: (c: number) => boolean = (c) => c === COST_LAND || c === COST_PLAN,
): boolean {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  // A little either side of the line, so it does not clip the corner of a cell.
  const ex = (-dy / len) * 0.2;
  const ey = (dx / len) * 0.2;
  const n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) * 3);
  for (let k = 1; k < n; k++) {
    const t = k / n;
    for (const side of [-1, 1]) {
      const i = cellOfPoint(a[0] + dx * t + side * ex, a[1] + dy * t + side * ey);
      if (i < 0) return false;
      if (i !== startCell && i !== endCell && !open(cost[i])) return false;
    }
  }
  return true;
}

/** Rounds the corners of a line (Chaikin), keeping its two ends. */
export function rounded(points: Point[], times = 2): Point[] {
  let p = points;
  for (let n = 0; n < times; n++) {
    if (p.length < 3) return p;
    const out: Point[] = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const [x0, y0] = p[i];
      const [x1, y1] = p[i + 1];
      if (i > 0) out.push([0.75 * x0 + 0.25 * x1, 0.75 * y0 + 0.25 * y1]);
      if (i < p.length - 2) out.push([0.25 * x0 + 0.75 * x1, 0.25 * y0 + 0.75 * y1]);
    }
    out.push(p[p.length - 1]);
    p = out;
  }
  return p;
}

/** Length of a line. */
export function lengthOf(points: Point[]): number {
  let n = 0;
  for (let i = 1; i < points.length; i++) n += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  return n;
}

/** The point `along` cells down a line, and the way it heads there. */
export function along(points: Point[], s: number): { x: number; y: number; dx: number; dy: number } {
  let left = Math.max(0, s);
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const len = Math.hypot(x1 - x0, y1 - y0);
    if (left <= len || i === points.length - 1) {
      const t = len ? Math.min(1, left / len) : 1;
      return { x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t, dx: len ? (x1 - x0) / len : 1, dy: len ? (y1 - y0) / len : 0 };
    }
    left -= len;
  }
  const last = points[points.length - 1];
  return { x: last[0], y: last[1], dx: 1, dy: 0 };
}

/** A small binary heap of cell indices by distance. */
class Heap {
  private ids: number[] = [];
  private keys: number[] = [];
  get size(): number {
    return this.ids.length;
  }
  push(id: number, key: number): void {
    const { ids, keys } = this;
    let i = ids.length;
    ids.push(id);
    keys.push(key);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (keys[p] <= key) break;
      ids[i] = ids[p];
      keys[i] = keys[p];
      i = p;
    }
    ids[i] = id;
    keys[i] = key;
  }
  pop(): [number, number] {
    const { ids, keys } = this;
    const top = ids[0];
    const topKey = keys[0];
    const id = ids.pop()!;
    const key = keys.pop()!;
    const n = ids.length;
    if (n) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && keys[c + 1] < keys[c]) c++;
        if (keys[c] >= key) break;
        ids[i] = ids[c];
        keys[i] = keys[c];
        i = c;
      }
      ids[i] = id;
      keys[i] = key;
    }
    return [top, topKey];
  }
}
