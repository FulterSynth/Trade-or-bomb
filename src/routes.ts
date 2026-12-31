import { HALL_SIZE, TERRITORY_R2, TERRITORY_RADIUS } from './config';
import type { Point } from './buildings';
import { isField, isPasture, layoutOf, PASTURE_PLAN, RESIDENTIAL, ROAD, ROAD_PLAN, ZONE_CELLS, ZONE_SIDE, type ZoneGrid } from './zones';

// Ways across a country: what each cell of the square around a town hall is
// like to walk or drive on, the cheapest way between two cells, and turning
// a walk from cell to cell into a natural line. Positions are in cells,
// relative to the north-west corner of the hall's centre cell; cell (dc, dr)
// spans [dc, dc + 1] × [dr, dr + 1].

export type { Point };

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

/** The sides of the town hall a door can face: south, east, west, north (the order they are preferred in). */
export type Side = 0 | 1 | 2 | 3;

/** The town hall's door on one side. */
export interface Door {
  side: Side;
  /** The cell in front of it. */
  cell: number;
  /** Where people stand outside it, and just inside it. */
  out: Point;
  in: Point;
  /** Out of the door, and along the side to its right as you look out. */
  n: Point;
  t: Point;
}

export const DOORS: readonly Door[] = [
  { side: 0, cell: cellIndex(0, HALF + 1), out: [0.5, HALF + 1.06], in: [0.5, 1.1], n: [0, 1], t: [-1, 0] },
  { side: 1, cell: cellIndex(HALF + 1, 0), out: [HALF + 1.06, 0.34], in: [1.35, 0.34], n: [1, 0], t: [0, 1] },
  { side: 2, cell: cellIndex(-HALF - 1, 0), out: [-HALF - 0.06, 0.34], in: [-0.35, 0.34], n: [-1, 0], t: [0, -1] },
  { side: 3, cell: cellIndex(0, -HALF - 1), out: [0.5, -HALF - 0.06], in: [0.5, -0.42], n: [0, -1], t: [1, 0] },
];

/** The cell `a` along and `b` out from a door's side (a door's own cell is a = 0, b = 2). */
export const sideCell = (door: Door, a: number, b: number) => cellIndex(a * door.t[0] + b * door.n[0], a * door.t[1] + b * door.n[1]);
/** The middle of the cell `a` along and `b` out from a door's side, or between cells for fractions. */
export const sidePoint = (door: Door, a: number, b: number): Point => [0.5 + a * door.t[0] + b * door.n[0], 0.5 + a * door.t[1] + b * door.n[1]];

/**
 * Which side of a town hall its door faces: the south, unless the land in
 * front of another side is more open (a mountain or the sea right below the
 * hall turns it, and so does an older neighbour's land, see territory.ts
 * landMask). Only the land counts, so the door stays where it is.
 */
export function doorSide(hall: { col: number; row: number; land?: Uint8Array | null }, code: (col: number, row: number) => number): Side {
  const flat = (i: number) => {
    if (i < 0) return false;
    // An older neighbour's land counts as no way out at all.
    if (hall.land && !hall.land[i]) return false;
    const [dc, dr] = cellAt(i);
    const land = code(hall.col + dc, hall.row + dr);
    return land >= 1 && land <= 3;
  };
  let best: Side = 0;
  let bestScore = -1;
  for (const door of DOORS) {
    if (!flat(door.cell)) continue;
    // The land in front: three cells wide, three deep.
    let score = 0;
    for (let b = 2; b <= 4; b++) for (let a = -1; a <= 1; a++) if (flat(sideCell(door, a, b))) score++;
    if (score > bestScore) {
      bestScore = score;
      best = door.side;
    }
  }
  return best;
}

/** Cost of crossing a cell on foot: roads are much the easiest way, buildings are walked round when it is not far. */
export const COST_ROAD = 2;
/** Planned road is the way people mean to go: they take it, and tread it into road. */
export const COST_PLAN = 3;
export const COST_LAND = 6;
/** Among trees: a little harder going than open land, so people keep to the open when it is no longer. */
export const COST_WOOD = 7;
/** Fields: people go round them rather than over the crops, when it is not far. */
export const COST_FIELD = 8;
export const COST_SLOPE = 9;
export const COST_FENCED = 30;
/** Past the border, off the road: a little harder going than at home, so people keep to their own country when it is no longer. */
export const COST_OUT = 8;
export const COST_OUT_WOOD = 10;
/** Things lying on a cell: people go well round them, and step onto them only to reach them. */
export const COST_ITEMS = 40;
const COST_BUILT = 12;

/** What the ground of a country is like. */
export interface Ground {
  /** Per cell: 0 no way on foot, otherwise how hard it is to cross. */
  cost: Uint8Array;
  /** Per cell: 1 where a car can drive (flat land, roads; no buildings in its way). */
  drive: Uint8Array;
  /** The town hall's door. */
  door: Door;
}

/**
 * The ground of the square around a hall: `zones` says what stands where,
 * `code` what the land is (0 water, 1–3 flat land, 4–6 mountains), `wood`
 * how many trees stand on a cell and `items` how many things lie on it (by
 * index; a car gets through neither); `mine`, where an older neighbour
 * has part of the territory, which cells of it are the country's (see
 * territory.ts landMask).
 */
export function groundOf(
  hall: { col: number; row: number },
  zones: ZoneGrid | null,
  code: (col: number, row: number) => number,
  wood: (i: number) => number = () => 0,
  items: (i: number) => number = () => 0,
  mine: Uint8Array | null = null,
): Ground {
  const cost = new Uint8Array(ZONE_CELLS);
  const drive = new Uint8Array(ZONE_CELLS);
  const layout = layoutOf(zones);
  for (let i = 0; i < ZONE_CELLS; i++) {
    const [dc, dr] = cellAt(i);
    // An older neighbour's land within the territory is off limits, as past the border.
    if (dc * dc + dr * dr > TERRITORY_R2 || underHall(dc, dr) || (mine && !mine[i])) continue;
    const zone = zones ? zones[i] : 0;
    const land = code(hall.col + dc, hall.row + dr);
    const flat = land >= 1 && land <= 3;
    const trees = wood(i);
    const things = items(i);
    if (zone === ROAD) {
      cost[i] = COST_ROAD;
      drive[i] = 1;
    } else if (zone === ROAD_PLAN) {
      // People have to get onto planned road, even up a mountain, and through the trees still on it.
      cost[i] = !flat ? COST_SLOPE : trees ? COST_WOOD : things ? COST_ITEMS : COST_PLAN;
      drive[i] = flat && !trees && !things ? 1 : 0;
    } else if (layout.at[i] >= 0 && layout.buildings[layout.at[i]].kind === 'port' && (!flat || !layout.buildings[layout.at[i]].planned)) {
      // A port's pier is walked on as road (and the piles of one being built over the water, by its builders).
      cost[i] = layout.buildings[layout.at[i]].planned ? COST_LAND : COST_ROAD;
    } else if (flat) {
      const b = layout.at[i] >= 0 ? layout.buildings[layout.at[i]] : null;
      if (b && !b.planned) cost[i] = COST_BUILT;
      else if (things) cost[i] = COST_ITEMS;
      else if (trees) cost[i] = COST_WOOD;
      else if (isField(zone)) cost[i] = COST_FIELD;
      // A pasture's fence is gone round, unless there is work inside it.
      else if (isPasture(zone) && zone !== PASTURE_PLAN) cost[i] = COST_FENCED;
      else cost[i] = COST_LAND;
      // Residential plots are open land until a home stands on them; a planned farm's ground is already taken.
      drive[i] = (zone === 0 || zone === RESIDENTIAL) && !trees && !things ? 1 : 0;
    }
  }
  return { cost, drive, door: DOORS[doorSide({ col: hall.col, row: hall.row, land: mine }, code)] };
}

/**
 * The side of the square of cells a grid of costs covers: a hall's square
 * (ZONE_SIDE across), or the bigger square round it that people's walks are
 * planned on (see ways.ts). Cells of either are indexed row by row from the
 * north-west corner, with the hall's middle cell in the middle.
 */
const sideOf = (cost: Uint8Array) => (cost.length === ZONE_CELLS ? ZONE_SIDE : Math.round(Math.sqrt(cost.length)));

/**
 * Cells a walk may take past the square of a grid of costs: road further
 * out (see ways.ts). They are numbered on from the square's last cell, and
 * their costs follow the square's in the same array.
 */
export interface Further {
  /** The cell at (dc, dr) past the square, or -1 for none. */
  index(dc: number, dr: number): number;
  /** Where a cell past the square is. */
  at(i: number): Point;
}

/** What a grid of costs covers: a square `side` cells across, and maybe cells further out. */
export interface Space {
  side: number;
  further?: Further | null;
}

const spaceOf = (cost: Uint8Array, space?: Space | null): Space => space ?? { side: sideOf(cost) };
/** The cell (dc, dr) of an index of a square `side` cells across. */
const atIn = (side: number, i: number): Point => [(i % side) - (side - 1) / 2, Math.floor(i / side) - (side - 1) / 2];
/** The cell at (dc, dr): of the square, or further out, or -1. */
const nodeAt = (space: Space, dc: number, dr: number) => {
  const r = (space.side - 1) / 2;
  if (Math.abs(dc) <= r && Math.abs(dr) <= r) return (dr + r) * space.side + dc + r;
  return space.further ? space.further.index(dc, dr) : -1;
};
/** Where a cell is, of the square or further out. */
const nodeCell = (space: Space, i: number): Point => (i < space.side * space.side ? atIn(space.side, i) : space.further!.at(i));

/** Distances from one cell to every other over `cost` (Dijkstra, eight ways), and the way back. */
export function spread(cost: Uint8Array, from: number, to = -1, space?: Space | null): { dist: Float32Array; prev: Int32Array } {
  const dist = new Float32Array(cost.length);
  const prev = new Int32Array(cost.length);
  search(cost, from, to, dist, prev, spaceOf(cost, space));
  return { dist, prev };
}

/** What route() works in, by the number of cells of the grid, kept from one way to the next (people plan many). */
const scratch = new Map<number, { dist: Float32Array; prev: Int32Array }>();
const heap = { ids: [] as number[], keys: [] as number[] };

/** Fills in `dist` and `prev` from `from` over `cost` (stopping once `to` is reached). */
function search(cost: Uint8Array, from: number, to: number, dist: Float32Array, prev: Int32Array, space: Space): void {
  const { side, further } = space;
  const half = (side - 1) / 2;
  const square = side * side;
  dist.fill(Infinity);
  prev.fill(-1);
  if (from < 0 || from >= cost.length || !cost[from]) return;
  const heap = new Heap();
  dist[from] = 0;
  heap.push(from, 0);
  while (heap.size) {
    const [i, d] = heap.pop();
    if (d > dist[i]) continue;
    if (i === to) break;
    if (i < square) {
      const x = i % side;
      const y = (i - x) / side;
      for (let k = 0; k < 8; k++) {
        const sx = STEP_X[k];
        const sy = STEP_Y[k];
        const nx = x + sx;
        const ny = y + sy;
        let j: number;
        if (nx < 0 || ny < 0 || nx >= side || ny >= side) {
          // Off the square: on to road further out, if there is any.
          if (!further) continue;
          j = further.index(nx - half, ny - half);
          if (j < 0 || !cost[j]) continue;
          if (sx && sy && (!cost[nodeAt(space, nx - half, y - half)] || !cost[nodeAt(space, x - half, ny - half)])) continue;
        } else {
          j = ny * side + nx;
          if (!cost[j]) continue;
          // No cutting corners past water, mountains or the town hall.
          if (sx && sy && (!cost[y * side + nx] || !cost[ny * side + x])) continue;
        }
        const nd = d + (STEP_W[k] * (cost[i] + cost[j])) / 2;
        if (nd < dist[j]) {
          dist[j] = nd;
          prev[j] = i;
          heap.push(j, nd);
        }
      }
    } else if (further) {
      // Road further out: its neighbours on either side of the square's edge.
      const [dc, dr] = further.at(i);
      for (let k = 0; k < 8; k++) {
        const sx = STEP_X[k];
        const sy = STEP_Y[k];
        const j = nodeAt(space, dc + sx, dr + sy);
        if (j < 0 || !cost[j]) continue;
        if (sx && sy) {
          const a = nodeAt(space, dc + sx, dr);
          const b = nodeAt(space, dc, dr + sy);
          if (a < 0 || b < 0 || !cost[a] || !cost[b]) continue;
        }
        const nd = d + (STEP_W[k] * (cost[i] + cost[j])) / 2;
        if (nd < dist[j]) {
          dist[j] = nd;
          prev[j] = i;
          heap.push(j, nd);
        }
      }
    }
  }
}

const STEP_X = [1, -1, 0, 0, 1, 1, -1, -1];
const STEP_Y = [0, 0, 1, -1, 1, -1, 1, -1];
const STEP_W = [10, 10, 10, 10, 14, 14, 14, 14];

/** The cells from `to` back to the start of a `spread`, or null if it cannot be reached. */
export function wayBack(prev: Int32Array, dist: Float32Array, to: number): number[] | null {
  if (to < 0 || dist[to] === Infinity) return null;
  const cells: number[] = [];
  for (let i = to; i !== -1; i = prev[i]) cells.push(i);
  return cells;
}

/** The cheapest way from one cell to another, as the cells along it, or null. */
export function route(cost: Uint8Array, from: number, to: number, space?: Space | null): number[] | null {
  let work = scratch.get(cost.length);
  if (!work) {
    // A town's grid grows as its road goes further: the scratch of the size before is let go.
    if (scratch.size > 8) scratch.clear();
    scratch.set(cost.length, (work = { dist: new Float32Array(cost.length), prev: new Int32Array(cost.length) }));
  }
  search(cost, from, to, work.dist, work.prev, spaceOf(cost, space));
  const back = wayBack(work.prev, work.dist, to);
  return back && back.reverse();
}

/**
 * Turns a walk from cell to cell into a natural one: along a road it keeps to
 * the middle of the road, across open land it heads straight for the next
 * place it can see instead of zigzagging from cell to cell.
 */
export function smooth(cost: Uint8Array, cells: number[], space?: Space | null): Point[] {
  const where = spaceOf(cost, space);
  const cellAt = (i: number) => nodeCell(where, i);
  const middle = (i: number): Point => {
    const [dc, dr] = cellAt(i);
    return [dc + 0.5, dr + 0.5];
  };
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
        if (offRoad && clear(cost, middle(cells[i]), middle(cells[k]), cells[i], cells[k], undefined, where)) {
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
  open: (c: number) => boolean = (c) => c === COST_LAND || c === COST_PLAN || c === COST_FIELD || c === COST_WOOD || c === COST_OUT || c === COST_OUT_WOOD,
  space?: Space | null,
): boolean {
  const where = spaceOf(cost, space);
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
      const i = nodeAt(where, Math.floor(a[0] + dx * t + side * ex), Math.floor(a[1] + dy * t + side * ey));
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

/**
 * Rounds every corner of a walk into a short curve, at most `radius` cells
 * either side of it, so people turn smoothly instead of on the spot. The
 * line keeps close to its corners, so it does not cut across what they walk
 * round.
 */
export function curve(points: Point[], radius = 0.4): Point[] {
  if (points.length < 3) return points;
  const out: Point[] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const [px, py] = points[i - 1];
    const [x, y] = points[i];
    const [nx, ny] = points[i + 1];
    const l1 = Math.hypot(x - px, y - py);
    const l2 = Math.hypot(nx - x, ny - y);
    if (l1 < 1e-6 || l2 < 1e-6) continue;
    const turn = ((x - px) * (nx - x) + (y - py) * (ny - y)) / (l1 * l2);
    if (turn > 0.998) {
      out.push(points[i]);
      continue;
    }
    // Into the corner and out of it, then a curve between the two points.
    const d = Math.min(radius, l1 / 2, l2 / 2);
    const ax = x - ((x - px) / l1) * d;
    const ay = y - ((y - py) / l1) * d;
    const bx = x + ((nx - x) / l2) * d;
    const by = y + ((ny - y) / l2) * d;
    const steps = turn < 0 ? 6 : 4;
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const u = 1 - t;
      out.push([u * u * ax + 2 * u * t * x + t * t * bx, u * u * ay + 2 * u * t * y + t * t * by]);
    }
  }
  out.push(points[points.length - 1]);
  return out;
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

/** A small binary heap of cell indices by distance (its arrays shared by every search, emptied first). */
class Heap {
  private ids: number[] = heap.ids;
  private keys: number[] = heap.keys;
  constructor() {
    this.ids.length = 0;
    this.keys.length = 0;
  }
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
