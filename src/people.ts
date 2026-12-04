import { HALL_SIZE, TERRITORY_RADIUS } from './config';
import { inDisc } from './territory';
import { COMMERCIAL, RESIDENTIAL, ZONE_CELLS, ZONE_SIDE, type ZoneGrid } from './zones';

// People: small dots that walk the streets of a country, the lines between
// cells. Each lives at a home (a residential cell, or by the town hall) and
// goes out again and again: to a shop, to the town hall, or for a walk, and
// back. Where everyone is follows from the clock alone, so it costs no
// network and every player sees the same streets at the same moment.

/** A person on screen: world position (in cells) and which way they walk. */
export interface Walker {
  x: number;
  y: number;
}

/** What people need to know about the ground: whether a cell is land they may walk by. */
export type Walkable = (col: number, row: number) => boolean;

/** People of a country without homes yet, living by the town hall. */
export const BASE_PEOPLE = 6;
/** More people for every home (residential cell). */
export const PEOPLE_PER_HOME = 2;
export const MAX_PEOPLE = 60;
/** One outing takes this long, plus up to PERIOD_SPREAD seconds more. */
const PERIOD = 26;
const PERIOD_SPREAD = 14;

const HALF = (HALL_SIZE - 1) / 2;
/** Street corners (relative to the hall's centre cell's corner) people living by the hall start from. */
const HALL_HOMES: [number, number][] = [
  [-HALF - 1, -HALF],
  [HALF + 2, -HALF],
  [-HALF - 1, HALF + 1],
  [HALF + 2, HALF + 1],
  [0, HALF + 2],
  [1, -HALF - 1],
];
/** The town hall's door: the street corner in the middle of its south side. */
const DOOR: [number, number] = [0, HALF + 1];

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

/** A street corner, relative to the corner at the north-west of the hall's centre cell. */
type Point = [number, number];

interface Trip {
  /** From home, along streets, to the goal: corners where the walk turns. */
  path: Point[];
  length: number;
  /** Goes inside at the goal (a shop, the town hall), or just stands there. */
  inside: boolean;
}

interface CacheEntry {
  zones: ZoneGrid | null;
  version: number;
  trip: Trip | null;
}

/**
 * Works out where the people of one country are at a moment. Keeps the walks
 * it has planned, so asking every frame costs little.
 */
export class People {
  private cache = new Map<string, CacheEntry>();

  /**
   * The people of the hall `key` at (col, row) out on the streets at `timeMs`
   * (milliseconds since 1970). `version` changes when the map under them
   * does; plans made before are made again.
   */
  walkers(
    hall: { key: string; col: number; row: number },
    zones: ZoneGrid | null,
    walkable: Walkable,
    timeMs: number,
    version = 0,
  ): Walker[] {
    if (this.cache.size > 20000) this.cache.clear();
    const homes: Point[] = [];
    const shops: Point[] = [];
    if (zones) {
      for (let i = 0; i < ZONE_CELLS; i++) {
        if (zones[i] !== RESIDENTIAL && zones[i] !== COMMERCIAL) continue;
        const dc = (i % ZONE_SIDE) - TERRITORY_RADIUS;
        const dr = Math.floor(i / ZONE_SIDE) - TERRITORY_RADIUS;
        (zones[i] === RESIDENTIAL ? homes : shops).push([dc, dr]);
      }
    }
    const count = Math.min(MAX_PEOPLE, BASE_PEOPLE + PEOPLE_PER_HOME * homes.length);
    const seed = hashString(hall.key);
    const seconds = timeMs / 1000;
    const out: Walker[] = [];
    for (let i = 0; i < count; i++) {
      const h = hash2(seed, i);
      const period = PERIOD + (h % PERIOD_SPREAD);
      const t = seconds + ((h >>> 8) % 997);
      const outing = Math.floor(t / period);
      const u = t / period - outing;
      // Inside at home at the start and the end of every outing.
      if (u < 0.1 || u >= 0.9) continue;
      const key = `${hall.key}/${i}/${outing}`;
      let entry = this.cache.get(key);
      if (!entry || entry.zones !== zones || entry.version !== version) {
        const home = homeOf(homes, i, h);
        entry = { zones, version, trip: plan(hall, home, shops, walkable, hash2(h, outing)) };
        this.cache.set(key, entry);
      }
      const trip = entry.trip;
      if (!trip) continue;
      let along: number;
      let lane: number;
      if (u < 0.45) {
        along = ((u - 0.1) / 0.35) * trip.length;
        lane = 1;
      } else if (u < 0.55) {
        if (trip.inside) continue;
        along = trip.length;
        lane = 1;
      } else {
        along = (1 - (u - 0.55) / 0.35) * trip.length;
        lane = -1;
      }
      const p = pointAlong(trip.path, along, lane * 0.09);
      out.push({ x: hall.col + p[0], y: hall.row + p[1] });
    }
    return out;
  }
}

/** Home of person i: a corner of one of the homes, or a corner by the town hall. */
function homeOf(homes: Point[], i: number, h: number): Point {
  if (!homes.length) return HALL_HOMES[i % HALL_HOMES.length];
  const [dc, dr] = homes[Math.floor(i / 2) % homes.length];
  // Each home has two people; they leave from opposite corners of the plot.
  return (h & 1) ^ (i & 1) ? [dc, dr] : [dc + 1, dr + 1];
}

/** Where one outing goes, along streets clear of water and of the town hall. */
function plan(hall: { col: number; row: number }, home: Point, shops: Point[], walkable: Walkable, h: number): Trip | null {
  let goal: Point;
  let inside = true;
  const roll = h % 100;
  if (shops.length && roll < 60) {
    const [dc, dr] = shops[(h >>> 7) % shops.length];
    goal = (h >>> 3) & 1 ? [dc, dr + 1] : [dc + 1, dr];
  } else if (roll < (shops.length ? 75 : 40)) {
    goal = DOOR;
  } else {
    // A walk to a street corner somewhere in the territory.
    inside = false;
    let found: Point | null = null;
    for (let k = 0; k < 6 && !found; k++) {
      const g = hash2(h, k);
      const p: Point = [(g % (2 * TERRITORY_RADIUS - 1)) - TERRITORY_RADIUS + 1, ((g >>> 12) % (2 * TERRITORY_RADIUS - 1)) - TERRITORY_RADIUS + 1];
      if (inDisc(hall, hall.col + p[0], hall.row + p[1]) && cornerOpen(hall, p, walkable)) found = p;
    }
    if (!found) return null;
    goal = found;
  }
  if (goal[0] === home[0] && goal[1] === home[1]) return null;
  // Along the row first or along the column first, whichever is clear.
  const first = (h >>> 11) & 1;
  for (const across of [first, 1 - first]) {
    const corner: Point = across ? [goal[0], home[1]] : [home[0], goal[1]];
    // The turn stays inside the country, and so does the whole walk (the territory is round).
    if (!inDisc(hall, hall.col + corner[0], hall.row + corner[1])) continue;
    if (streetClear(hall, home, corner, walkable) && streetClear(hall, corner, goal, walkable)) {
      const path = [home, corner, goal].filter((p, i, all) => i === 0 || p[0] !== all[i - 1][0] || p[1] !== all[i - 1][1]);
      const length = Math.abs(goal[0] - home[0]) + Math.abs(goal[1] - home[1]);
      return { path, length, inside };
    }
  }
  return null;
}

/** A street corner people can stand at: land on at least one of its four cells. */
function cornerOpen(hall: { col: number; row: number }, [x, y]: Point, walkable: Walkable): boolean {
  const c = hall.col + x;
  const r = hall.row + y;
  return walkable(c - 1, r - 1) || walkable(c, r - 1) || walkable(c - 1, r) || walkable(c, r);
}

/** Every stretch of street between two corners in a line has land on one side and no town hall on both. */
function streetClear(hall: { col: number; row: number }, a: Point, b: Point, walkable: Walkable): boolean {
  const onHall = (dc: number, dr: number) => Math.abs(dc) <= HALF && Math.abs(dr) <= HALF;
  if (a[1] === b[1]) {
    const y = a[1];
    for (let x = Math.min(a[0], b[0]); x < Math.max(a[0], b[0]); x++) {
      // The stretch from corner (x, y) to (x + 1, y) runs between cells (x, y - 1) and (x, y).
      if (onHall(x, y - 1) && onHall(x, y)) return false;
      if (!walkable(hall.col + x, hall.row + y - 1) && !walkable(hall.col + x, hall.row + y)) return false;
    }
  } else {
    const x = a[0];
    for (let y = Math.min(a[1], b[1]); y < Math.max(a[1], b[1]); y++) {
      if (onHall(x - 1, y) && onHall(x, y)) return false;
      if (!walkable(hall.col + x - 1, hall.row + y) && !walkable(hall.col + x, hall.row + y)) return false;
    }
  }
  return true;
}

/** The point `along` corners down a path, moved `side` cells to the right of the way it goes. */
function pointAlong(path: Point[], along: number, side: number): [number, number] {
  let left = along;
  for (let i = 1; i < path.length; i++) {
    const [x0, y0] = path[i - 1];
    const [x1, y1] = path[i];
    const len = Math.abs(x1 - x0) + Math.abs(y1 - y0);
    if (left <= len || i === path.length - 1) {
      const t = len ? Math.min(1, left / len) : 1;
      const dx = Math.sign(x1 - x0);
      const dy = Math.sign(y1 - y0);
      // Right of the direction of travel, so people coming and going pass each other.
      return [x0 + (x1 - x0) * t - dy * side, y0 + (y1 - y0) * t + dx * side];
    }
    left -= len;
  }
  return path[path.length - 1];
}
