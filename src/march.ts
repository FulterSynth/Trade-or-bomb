import type { Point } from './buildings';
import { along, curve, COST_FENCED, COST_FIELD, COST_LAND, COST_ROAD, lengthOf, route, smooth, underHall } from './routes';
import { isField, isPasture, layoutOf, PASTURE_PLAN, ROAD, ZONE_SIDE, type ZoneGrid } from './zones';

// The way of an army: from its own town hall to the one it goes to, round
// everything built by any country on it, along roads where there are any, and
// round water and mountains where that is not far. In streets the ranks draw
// together, and spread again past them. All of it is reckoned from what
// stands there, so that every browser that sees the same buildings sees the
// same way.
//
// Places are in cells from the north-west corner of the middle cell of the
// hall gone to, as in battle.ts.

/** Walls, and what one wades or climbs only where there is no other way or it is far. */
const COST_WATER = 90;
const COST_ROCK = 36;
const COST_WALL = 250;
/** How far round the straight line a way is looked for, and how long a piece of it is looked for at a time (cells). */
const MARGIN = 18;
const PIECE = 56;
/** Ways longer than this are first looked for on a map this many cells across. */
const FAR = 110;
const COARSE = 72;
/** Between two places the width of the way is known at, and how fast ranks spread (cells a cell). */
const EVERY = 0.5;
const SPREAD = 0.35;

export interface City {
  /** Its hall's middle cell, from the one of the hall gone to. */
  dc: number;
  dr: number;
  zones: ZoneGrid | null;
}

const HALF = (ZONE_SIDE - 1) / 2;
/** Whether somebody can step on it at all. */
const OPEN = (c: number) => c > 0 && c < COST_FENCED;

/** The ground between two cities. `code`: what the land of a cell is (0 water, 1–3 flat, 4–6 mountains). */
export class Land {
  constructor(
    private readonly cities: readonly City[],
    private readonly code: (dc: number, dr: number) => number,
  ) {}

  /** How hard a cell is to cross; 0 for a wall. */
  cost(c: number, r: number): number {
    let on = 0;
    for (const city of this.cities) {
      const [dc, dr] = [c - city.dc, r - city.dr];
      if (Math.abs(dc) > HALF || Math.abs(dr) > HALF) continue;
      if (underHall(dc, dr)) return 0;
      if (!city.zones) continue;
      const i = (dr + HALF) * ZONE_SIDE + dc + HALF;
      const zone = city.zones[i];
      if (!zone) continue;
      if (zone === ROAD) return COST_ROAD;
      const layout = layoutOf(city.zones);
      const b = layout.at[i] >= 0 ? layout.buildings[layout.at[i]] : null;
      if (b && !b.planned) {
        // A pier is walked on.
        if (b.kind === 'port' && !this.flat(c, r)) return COST_ROAD;
        return 0;
      }
      if (isPasture(zone) && zone !== PASTURE_PLAN) on = COST_FENCED;
      else if (isField(zone)) on = Math.max(on, COST_FIELD);
    }
    if (on) return on;
    const code = this.code(c, r);
    return code === 0 ? COST_WATER : code <= 3 ? COST_LAND : COST_ROCK;
  }

  private flat(c: number, r: number): boolean {
    const code = this.code(c, r);
    return code >= 1 && code <= 3;
  }

  open(x: number, y: number): boolean {
    return OPEN(this.cost(Math.floor(x), Math.floor(y)));
  }

  /** The place itself, or the middle of the nearest cell one can stand on. */
  free(x: number, y: number): Point {
    if (this.open(x, y)) return [x, y];
    const [c, r] = [Math.floor(x), Math.floor(y)];
    for (let far = 1; far <= MARGIN; far++) {
      let best: Point | null = null;
      let least = Infinity;
      for (let dr = -far; dr <= far; dr++)
        for (let dc = -far; dc <= far; dc += Math.abs(dr) === far ? 1 : 2 * far) {
          const d = Math.hypot(c + dc + 0.5 - x, r + dr + 0.5 - y);
          if (d < least && OPEN(this.cost(c + dc, r + dr))) [least, best] = [d, [c + dc + 0.5, r + dr + 0.5]];
        }
      if (best) return best;
    }
    return [x, y];
  }

  /** The points of a way round every building from one place to another: straight where nothing is in between. */
  way(from: Point, to: Point): Point[] {
    const far = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const stops: Point[] = [from];
    if (far > FAR) stops.push(...this.roughly(from, to));
    else if (far > PIECE) for (let k = 1, n = Math.ceil(far / PIECE); k < n; k++) stops.push([from[0] + ((to[0] - from[0]) * k) / n, from[1] + ((to[1] - from[1]) * k) / n]);
    for (let k = 1; k < stops.length; k++) stops[k] = this.free(...stops[k]);
    stops.push(to);
    const out: Point[] = [from];
    for (let k = 1; k < stops.length; k++) out.push(...this.piece(stops[k - 1], stops[k]).slice(1));
    return out;
  }

  /** The stops of a long way, by the land alone. */
  private roughly(from: Point, to: Point): Point[] {
    const far = Math.max(Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1]));
    const size = Math.ceil(far / COARSE);
    const half = Math.ceil(far / size / 2) + 12;
    const [mx, my] = [Math.floor((from[0] + to[0]) / 2), Math.floor((from[1] + to[1]) / 2)];
    const side = 2 * half + 1;
    const cost = new Uint8Array(side * side);
    for (let r = -half; r <= half; r++)
      for (let c = -half; c <= half; c++) {
        const code = this.code(mx + c * size, my + r * size);
        cost[(r + half) * side + c + half] = code === 0 ? COST_WATER : code <= 3 ? COST_LAND : COST_ROCK;
      }
    const cell = ([x, y]: Point) => (Math.round((y - my) / size) + half) * side + Math.round((x - mx) / size) + half;
    const cells = route(cost, cell(from), cell(to), { side });
    if (!cells) return [];
    const turns = smooth(cost, cells, { side }).map(([x, y]): Point => [mx + (x - 0.5) * size + 0.5, my + (y - 0.5) * size + 0.5]);
    turns[0] = from;
    turns[turns.length - 1] = to;
    const out: Point[] = [];
    const long = lengthOf(turns);
    for (let k = 1, n = Math.ceil(long / PIECE); k < n; k++) {
      const p = along(turns, (long * k) / n);
      out.push([p.x, p.y]);
    }
    return out;
  }

  /** Whether one gets straight from one place to another over open land. */
  straight(a: Point, b: Point): boolean {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const len = Math.hypot(dx, dy) || 1;
    const [ex, ey] = [(-dy / len) * 0.3, (dx / len) * 0.3];
    for (let k = 0, n = Math.ceil(len * 3); k <= n; k++)
      for (const s of [-1, 1]) if (!this.open(a[0] + (dx * k) / n + s * ex, a[1] + (dy * k) / n + s * ey)) return false;
    return true;
  }

  private piece(from: Point, to: Point): Point[] {
    if (this.straight(from, to)) return [from, to];
    const [mx, my] = [Math.floor((from[0] + to[0]) / 2), Math.floor((from[1] + to[1]) / 2)];
    const half = Math.ceil(Math.max(Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1])) / 2) + MARGIN;
    const side = 2 * half + 1;
    const cost = new Uint8Array(side * side);
    for (let r = -half; r <= half; r++) for (let c = -half; c <= half; c++) cost[(r + half) * side + c + half] = this.cost(mx + c, my + r);
    const cell = ([x, y]: Point) => (Math.floor(y) - my + half) * side + Math.floor(x) - mx + half;
    const [a, b] = [cell(from), cell(to)];
    // Out of a wall one starts in, and into one they end in: no way else begins or ends there.
    if (!cost[a]) cost[a] = COST_WALL;
    if (!cost[b]) cost[b] = COST_WALL;
    let cells = route(cost, a, b, { side });
    if (!cells) {
      // Walled in: over the fewest walls.
      for (let i = 0; i < cost.length; i++) if (!cost[i]) cost[i] = COST_WALL;
      cells = route(cost, a, b, { side });
    }
    if (!cells) return [from, to];
    const out = smooth(cost, cells, { side }).map(([x, y]): Point => [x + mx, y + my]);
    if (out.length === 1) return [from, to];
    // From the very place to the first corner, unless a wall is between.
    if (out.length > 2 && this.straight(from, out[1])) out[0] = from;
    else out.unshift(from);
    if (out.length > 2 && this.straight(out[out.length - 2], to)) out[out.length - 1] = to;
    else out.push(to);
    return out;
  }
}

/** The points of a way round every building of any country: straight ahead where the ground is not known. */
export const wayBetween = (land: Land | null, from: Point, to: Point): Point[] => (land ? land.way(from, to) : [from, to]);

/** The road an army goes, and how much room there is on either side of it. */
export class Column {
  readonly long: number;
  private readonly spots: { x: number; y: number; nx: number; ny: number }[] = [];
  /** How far one may be to the right (0) and to the left (1) of each spot. */
  private readonly room: [number[], number[]] = [[], []];

  constructor(land: Land | null, from: Point, to: Point, wide: number) {
    const line = curve(wayBetween(land, from, to), 0.7);
    this.long = lengthOf(line);
    const n = Math.max(1, Math.ceil(this.long / EVERY));
    // Walked once, not looked for from its beginning for every spot.
    const on: Point[] = [];
    let k = 1;
    let before = 0;
    for (let i = 0; i <= n; i++) {
      const s = (this.long * i) / n;
      let len = Math.hypot(line[k][0] - line[k - 1][0], line[k][1] - line[k - 1][1]);
      while (k < line.length - 1 && before + len < s) {
        before += len;
        k++;
        len = Math.hypot(line[k][0] - line[k - 1][0], line[k][1] - line[k - 1][1]);
      }
      const t = len ? Math.min(1, (s - before) / len) : 0;
      on.push([line[k - 1][0] + (line[k][0] - line[k - 1][0]) * t, line[k - 1][1] + (line[k][1] - line[k - 1][1]) * t]);
    }
    for (let i = 0; i <= n; i++) {
      // Which way they face, turning gently.
      const [a, b] = [on[Math.max(0, i - 4)], on[Math.min(n, i + 4)]];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      this.spots.push({ x: on[i][0], y: on[i][1], nx: -(b[1] - a[1]) / len, ny: (b[0] - a[0]) / len });
    }
    for (const side of [0, 1] as const) {
      const room = this.room[side];
      for (const { x, y, nx, ny } of this.spots) {
        let w = land ? 0 : wide;
        if (land) while (w < wide && land.open(x + nx * (side ? 1 : -1) * (w + 0.55), y + ny * (side ? 1 : -1) * (w + 0.55))) w += 0.25;
        room.push(Math.min(wide, w));
      }
      for (let i = 1; i <= n; i++) room[i] = Math.min(room[i], room[i - 1] + SPREAD * EVERY);
      for (let i = n - 1; i >= 0; i--) room[i] = Math.min(room[i], room[i + 1] + SPREAD * EVERY);
    }
  }

  /** The place `s` cells down the road and `aside` cells to the left of it (to the right below 0), as far as there is room. */
  at(s: number, aside: number): Point {
    const at = Math.max(0, Math.min(1, this.long ? s / this.long : 0)) * (this.spots.length - 1);
    const i = Math.min(this.spots.length - 2, Math.floor(at));
    const t = at - i;
    const [a, b] = [this.spots[i], this.spots[i + 1]];
    const room = this.room[aside > 0 ? 1 : 0];
    const w = Math.sign(aside) * Math.min(Math.abs(aside), room[i] + (room[i + 1] - room[i]) * t);
    return [a.x + (b.x - a.x) * t + (a.nx + (b.nx - a.nx) * t) * w, a.y + (b.y - a.y) * t + (a.ny + (b.ny - a.ny) * t) * w];
  }
}
