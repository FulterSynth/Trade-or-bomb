import { HALL_SIZE, TERRITORY_R2, TERRITORY_RADIUS } from './config';
import { COMMERCIAL, RESIDENTIAL, ROAD, ZONE_CELLS, ZONE_SIDE, type ZoneGrid } from './zones';

// People: round figures who walk about a country. Each lives at a home (a
// residential cell, or by the town hall while there are no homes) and goes
// out again and again, wherever their job takes them, across open land but
// by road whenever there is one going their way. Where everyone is follows
// from the clock and the country's data alone, so it costs no network and
// every player sees the same people in the same places.

/** Jobs, in the order of the town hall window: 0 unemployed, 1 transport, 2 building, 3 workers. */
export type Job = 0 | 1 | 2 | 3;
export const UNEMPLOYED = 0;
export const TRANSPORT = 1;
export const BUILDING = 2;
export const WORKERS = 3;

/** How many people the player has put to each job (the rest are unemployed). */
export interface Jobs {
  transport: number;
  build: number;
  work: number;
}

/** A person on screen: world position (in cells) and their job. */
export interface Walker {
  x: number;
  y: number;
  job: Job;
}

/** The ground under a cell: 0 water, 1–3 flat land, 4–6 mountains. */
export type Ground = (col: number, row: number) => number;

/** A new country starts with this many people, living by the town hall. */
export const BASE_PEOPLE = 4;
/** More people for every home (residential cell). */
export const PEOPLE_PER_HOME = 2;
export const MAX_PEOPLE = 60;
/** One outing takes this long, plus up to PERIOD_SPREAD seconds more. */
const PERIOD = 30;
const PERIOD_SPREAD = 16;
/** Walking pace in cells a second; carriers are quicker. Long walks go faster so they fit in an outing. */
const PACE = 1.1;
const CARRIER_PACE = 1.6;
/** New walks planned per country per frame. */
const PLANS_PER_CALL = 12;

const HALF = (HALL_SIZE - 1) / 2;
/** Cells just outside the town hall that people without homes come out of. */
const HALL_HOMES: Point[] = [
  [0, HALF + 1],
  [-HALF - 1, 0],
  [HALF + 1, 0],
  [0, -HALF - 1],
  [-HALF - 1, HALF + 1],
  [HALF + 1, HALF + 1],
];
/** The town hall's door: the cell in front of the middle of its south side. */
const DOOR: Point = [0, HALF + 1];

/** People in a country with these zones. */
export function population(zones: ZoneGrid | null | undefined): number {
  let homes = 0;
  if (zones) for (let i = 0; i < ZONE_CELLS; i++) if (zones[i] === RESIDENTIAL) homes++;
  return Math.min(MAX_PEOPLE, BASE_PEOPLE + PEOPLE_PER_HOME * homes);
}

/**
 * How many of `total` people do each job: [unemployed, transport, building,
 * workers]. Jobs asked for beyond the people there are go unfilled, the last
 * ones first.
 */
export function jobCounts(total: number, jobs: Partial<Jobs> | null | undefined): [number, number, number, number] {
  let left = total;
  const take = (n: unknown) => {
    const want = typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
    const got = Math.min(left, want);
    left -= got;
    return got;
  };
  const transport = take(jobs?.transport);
  const build = take(jobs?.build);
  const work = take(jobs?.work);
  return [left, transport, build, work];
}

export function hashString(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function hash2(a: number, b: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return (h ^ (h >>> 15)) >>> 0;
}

/** A cell, relative to the hall's centre cell. */
type Point = [number, number];

interface Trip {
  /** From home to the goal: points (cell units, relative to the hall's centre cell's corner) where the walk turns. */
  path: [number, number][];
  /** Length of the walk to the goal, along `path`. */
  length: number;
  /** Goes inside at the goal (a shop, the town hall), or stays out there. */
  inside: boolean;
}

/** What a country's ground is like for walking: per cell of its square, 0 no way, else the cost of crossing it. */
interface Ground2 {
  cost: Uint8Array;
  homes: Point[];
  shops: Point[];
  roads: Point[];
  land: Point[];
}

/** Cost of crossing a cell: roads are much the easiest way, buildings are walked round when it is not far. */
const COST_ROAD = 2;
const COST_LAND = 5;
const COST_BUILT = 9;

const at = ([dc, dr]: Point) => (dr + TERRITORY_RADIUS) * ZONE_SIDE + dc + TERRITORY_RADIUS;
const pointOf = (i: number): Point => [(i % ZONE_SIDE) - TERRITORY_RADIUS, Math.floor(i / ZONE_SIDE) - TERRITORY_RADIUS];

/**
 * Works out where the people of one country are at a moment. Keeps the walks
 * it has planned, so asking every frame costs little.
 */
export class People {
  private trips = new Map<string, Trip | null>();
  private grounds = new Map<string, { zones: ZoneGrid | null; version: number; ground: Ground2 }>();

  /**
   * The people of the hall `key` at (col, row) out and about at `timeMs`
   * (milliseconds since 1970). `version` changes when the map under them
   * does; plans made before are made again.
   */
  walkers(
    hall: { key: string; col: number; row: number },
    zones: ZoneGrid | null,
    ground: Ground,
    timeMs: number,
    version = 0,
    jobs: Partial<Jobs> | null = null,
  ): Walker[] {
    let cached = this.grounds.get(hall.key);
    if (!cached || cached.zones !== zones || cached.version !== version) {
      if (this.grounds.size > 200) this.grounds.clear();
      cached = { zones, version, ground: groundOf(hall, zones, ground) };
      this.grounds.set(hall.key, cached);
      // Walks planned on the old ground are planned again.
      for (const key of this.trips.keys()) if (key.startsWith(`${hall.key}/`)) this.trips.delete(key);
    }
    if (this.trips.size > 20000) this.trips.clear();
    const g = cached.ground;
    const count = population(zones);
    const [, transport, build, work] = jobCounts(count, jobs);
    const seed = hashString(hall.key);
    const seconds = timeMs / 1000;
    const out: Walker[] = [];
    let planned = 0;
    for (let i = 0; i < count; i++) {
      const job: Job = i < transport ? TRANSPORT : i < transport + build ? BUILDING : i < transport + build + work ? WORKERS : UNEMPLOYED;
      const h = hash2(seed, i);
      const period = PERIOD + (h % PERIOD_SPREAD);
      const t = seconds + ((h >>> 8) % 997);
      const outing = Math.floor(t / period);
      const s = t - outing * period;
      const home = homeOf(g, i, h);
      const key = `${hall.key}/${i}/${job}/${outing}`;
      let trip = this.trips.get(key);
      if (trip === undefined) {
        // A few new walks a frame at most, so a country coming into view does not stall a frame; the rest appear next frame.
        if (++planned > PLANS_PER_CALL) continue;
        trip = plan(g, home, job, hash2(h, outing));
        this.trips.set(key, trip);
      }
      const p = place(trip, home, job, s, period, h);
      if (p) out.push({ x: hall.col + p[0], y: hall.row + p[1], job });
    }
    return out;
  }
}

/** Where a person is `s` seconds into an outing of `period` seconds, or null while indoors. */
function place(trip: Trip | null, home: Point, job: Job, s: number, period: number, h: number): [number, number] | null {
  const leave = 0.05 * period;
  const back = 0.95 * period;
  if (!trip) {
    // Nowhere to go this time: they stay out in front of home, shifting about a little.
    const a = (h % 628) / 100 + s * 0.3;
    return [home[0] + 0.5 + 0.12 * Math.cos(a), home[1] + 0.5 + 0.12 * Math.sin(a * 0.7)];
  }
  if (s < leave || s >= back) return null;
  const pace = Math.max(job === TRANSPORT ? CARRIER_PACE : PACE, trip.length / (0.4 * period));
  const walk = trip.length / pace;
  // Each walks a little to the right of the way they go, so people pass each other.
  const lane = 0.1 + ((h >>> 20) % 9) * 0.015;
  if (s < leave + walk) return pointAlong(trip.path, (s - leave) * pace, lane);
  if (s >= back - walk) return pointAlong(trip.path, (back - s) * pace, -lane);
  if (trip.inside) return null;
  // Out at the goal: they mill about it.
  const end = trip.path[trip.path.length - 1];
  const a = (h % 628) / 100 + s * 0.45;
  const r = job === BUILDING ? 0.22 : 0.14;
  return [end[0] + r * Math.cos(a), end[1] + r * Math.sin(a * 1.3)];
}

function groundOf(hall: { col: number; row: number }, zones: ZoneGrid | null, ground: Ground): Ground2 {
  const cost = new Uint8Array(ZONE_CELLS);
  const homes: Point[] = [];
  const shops: Point[] = [];
  const roads: Point[] = [];
  const land: Point[] = [];
  for (let i = 0; i < ZONE_CELLS; i++) {
    const [dc, dr] = pointOf(i);
    if (dc * dc + dr * dr > TERRITORY_R2) continue;
    if (Math.abs(dc) <= HALF && Math.abs(dr) <= HALF) continue;
    const zone = zones ? zones[i] : 0;
    const code = ground(hall.col + dc, hall.row + dr);
    if (zone === ROAD) {
      cost[i] = COST_ROAD;
      roads.push([dc, dr]);
    } else if (code >= 1 && code <= 3) {
      cost[i] = zone ? COST_BUILT : COST_LAND;
      if (zone === RESIDENTIAL) homes.push([dc, dr]);
      else if (zone === COMMERCIAL) shops.push([dc, dr]);
      else land.push([dc, dr]);
    }
  }
  return { cost, homes, shops, roads, land };
}

/** Home of person i: one of the homes (two people each), or a cell by the town hall. */
function homeOf(g: Ground2, i: number, h: number): Point {
  if (g.homes.length) return g.homes[Math.floor(i / PEOPLE_PER_HOME) % g.homes.length];
  for (let k = 0; k < HALL_HOMES.length; k++) {
    const p = HALL_HOMES[(i + k) % HALL_HOMES.length];
    if (g.cost[at(p)]) return p;
  }
  return HALL_HOMES[h % HALL_HOMES.length];
}

/** Picks one of `list`, or null when it is empty. */
const pick = <T>(list: T[], h: number): T | null => (list.length ? list[h % list.length] : null);

/** A cell within `reach` of `from` that people can stand on. */
function nearby(g: Ground2, from: Point, reach: number, h: number): Point | null {
  for (let k = 0; k < 8; k++) {
    const r = hash2(h, k);
    const p: Point = [from[0] + (r % (2 * reach + 1)) - reach, from[1] + ((r >>> 10) % (2 * reach + 1)) - reach];
    if (Math.abs(p[0]) <= TERRITORY_RADIUS && Math.abs(p[1]) <= TERRITORY_RADIUS && g.cost[at(p)] && g.cost[at(p)] !== COST_BUILT) return p;
  }
  return null;
}

/** Where one outing goes, and the way there. */
function plan(g: Ground2, home: Point, job: Job, h: number): Trip | null {
  const roll = h % 100;
  let goal: Point | null = null;
  let inside = false;
  if (job === WORKERS) {
    // To work: a shop, or the town hall while there are none.
    goal = pick(g.shops, h >>> 7) ?? DOOR;
    inside = true;
  } else if (job === TRANSPORT) {
    // Carrying goods: between the town hall and the shops, by road where they can.
    goal = roll < 50 ? pick(g.shops, h >>> 7) : pick(g.roads, h >>> 7);
    goal ??= DOOR;
  } else if (job === BUILDING) {
    // Builders go to a spot of open land and work there.
    goal = pick(g.land, h >>> 7);
  } else if (roll < 30 && g.shops.length) {
    goal = pick(g.shops, h >>> 7);
    inside = true;
  } else if (roll < 45) {
    goal = DOOR;
    inside = true;
  } else {
    // A stroll to somewhere near, often along a road.
    goal = (roll < 70 && pick(g.roads, h >>> 7)) || nearby(g, home, 7, h >>> 5);
  }
  if (!goal || (goal[0] === home[0] && goal[1] === home[1])) return null;
  const cells = route(g, home, goal);
  if (!cells) return null;
  const path = smooth(g, cells);
  if (goal === DOOR && inside) path.push([DOOR[0] + 0.5, DOOR[1] + 0.05]);
  let length = 0;
  for (let i = 1; i < path.length; i++) length += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
  return { path, length, inside };
}

const STEPS: [number, number, number][] = [
  [1, 0, 10],
  [-1, 0, 10],
  [0, 1, 10],
  [0, -1, 10],
  [1, 1, 14],
  [1, -1, 14],
  [-1, 1, 14],
  [-1, -1, 14],
];

/** The cheapest way from one cell to another (Dijkstra over the country's square), as a list of cells. */
function route(g: Ground2, from: Point, to: Point): Point[] | null {
  const start = at(from);
  const goal = at(to);
  if (!g.cost[start] || !g.cost[goal]) return null;
  const dist = new Float32Array(ZONE_CELLS).fill(Infinity);
  const prev = new Int16Array(ZONE_CELLS).fill(-1);
  const heap = new Heap();
  dist[start] = 0;
  heap.push(start, 0);
  while (heap.size) {
    const i = heap.pop();
    if (i === goal) break;
    const d = dist[i];
    const x = i % ZONE_SIDE;
    const y = (i - x) / ZONE_SIDE;
    for (const [sx, sy, w] of STEPS) {
      const nx = x + sx;
      const ny = y + sy;
      if (nx < 0 || ny < 0 || nx >= ZONE_SIDE || ny >= ZONE_SIDE) continue;
      const j = ny * ZONE_SIDE + nx;
      if (!g.cost[j]) continue;
      // No cutting corners past water or the town hall.
      if (sx && sy && (!g.cost[y * ZONE_SIDE + nx] || !g.cost[ny * ZONE_SIDE + x])) continue;
      const nd = d + (w * (g.cost[i] + g.cost[j])) / 2;
      if (nd < dist[j]) {
        dist[j] = nd;
        prev[j] = i;
        heap.push(j, nd);
      }
    }
  }
  if (dist[goal] === Infinity) return null;
  const cells: Point[] = [];
  for (let i = goal; i !== -1; i = prev[i]) cells.push(pointOf(i));
  return cells.reverse();
}

/**
 * Turns a walk from cell to cell into a natural one: along a road it keeps to
 * the middle of the road, across open land it heads straight for the next
 * place it can see instead of zigzagging from cell to cell.
 */
function smooth(g: Ground2, cells: Point[]): [number, number][] {
  const onRoad = (p: Point) => g.cost[at(p)] === COST_ROAD;
  const out: [number, number][] = [[cells[0][0] + 0.5, cells[0][1] + 0.5]];
  let i = 0;
  while (i < cells.length - 1) {
    let j = i + 1;
    if (!(onRoad(cells[i]) && onRoad(cells[i + 1]))) {
      // Off the road: as far ahead as it is clear in a straight line.
      for (let k = cells.length - 1; k > i + 1; k--) {
        if (clear(g, cells[i], cells[k]) && cells.slice(i + 1, k).every((c) => !onRoad(c))) {
          j = k;
          break;
        }
      }
    } else {
      // On the road: on to where it turns.
      const dx = cells[i + 1][0] - cells[i][0];
      const dy = cells[i + 1][1] - cells[i][1];
      while (
        j < cells.length - 1 &&
        onRoad(cells[j + 1]) &&
        cells[j + 1][0] - cells[j][0] === dx &&
        cells[j + 1][1] - cells[j][1] === dy
      )
        j++;
    }
    out.push([cells[j][0] + 0.5, cells[j][1] + 0.5]);
    i = j;
  }
  return out;
}

/** Whether the straight line between two cell centres only crosses open, walkable cells. */
function clear(g: Ground2, a: Point, b: Point): boolean {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) * 3);
  for (let k = 1; k < n; k++) {
    const t = k / n;
    // A little either side of the line, so it does not clip the corner of a cell.
    for (const e of [-0.2, 0.2]) {
      const x = Math.floor(a[0] + 0.5 + dx * t + e);
      const y = Math.floor(a[1] + 0.5 + dy * t - e);
      if (Math.abs(x) > TERRITORY_RADIUS || Math.abs(y) > TERRITORY_RADIUS) return false;
      const c = g.cost[at([x, y])];
      if (c !== COST_LAND && !(x === a[0] && y === a[1]) && !(x === b[0] && y === b[1])) return false;
    }
  }
  return true;
}

/** The point `along` cells down a path, moved `side` cells to the right of the way it goes. */
function pointAlong(path: [number, number][], along: number, side: number): [number, number] {
  let left = Math.max(0, along);
  for (let i = 1; i < path.length; i++) {
    const [x0, y0] = path[i - 1];
    const [x1, y1] = path[i];
    const len = Math.hypot(x1 - x0, y1 - y0);
    if (left <= len || i === path.length - 1) {
      const t = len ? Math.min(1, left / len) : 1;
      const ux = len ? (x1 - x0) / len : 0;
      const uy = len ? (y1 - y0) / len : 0;
      return [x0 + (x1 - x0) * t - uy * side, y0 + (y1 - y0) * t + ux * side];
    }
    left -= len;
  }
  return path[path.length - 1];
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
  pop(): number {
    const { ids, keys } = this;
    const top = ids[0];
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
    return top;
  }
}
