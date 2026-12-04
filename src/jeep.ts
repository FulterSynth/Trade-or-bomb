import { TERRITORY_R2, TERRITORY_RADIUS } from './config';
import { along, cellAt, cellIndex, cellOfPoint, clear, type Ground, lengthOf, middle, type Point, rounded, spread, wayBack } from './routes';
import { ZONE_CELLS } from './zones';

// The founding of a country: an open-top army jeep with five people on board
// drives up to the new town hall, four of them get out by the door, and the
// driver drives on and out of the country. Where the jeep is follows from
// the time since the founding alone, so everyone watching sees the same.

/** How big the jeep is drawn: its body is 1.24 × 0.68 of this many cells. */
export const JEEP_SIZE = 1.4;
/** Seats, in cells along the jeep (forward) and across it (to the right): the driver first. */
export const SEATS: Point[] = [
  [0.18, -0.21],
  [0.18, 0.21],
  [-0.43, -0.22],
  [-0.43, 0],
  [-0.43, 0.22],
];
/** Where the four who get out stand, in front of the town hall door. */
const SPOTS: Point[] = [
  [0.2, 2.26],
  [0.8, 2.26],
  [-0.4, 2.3],
  [1.4, 2.3],
];
/** The line the jeep stops on, along the south side of the town hall, clear of the people getting out. */
const STOP_Y = 3.2;
const SPEED = 3.4;

export interface JeepPlan {
  /** The whole drive, from outside the country to outside it again. */
  path: Point[];
  length: number;
  /** How far along the path it stops by the door. */
  stopAt: number;
  /** Seconds after the founding: it stops, drives off again, and is gone. */
  tStop: number;
  tLeave: number;
  tEnd: number;
  /** The four who get out: when, from which seat (an index into SEATS), and where they go to stand. */
  exits: { t: number; seat: number; spot: Point }[];
}

/** The jeep at a moment: where, which way it faces, how many are still on board, and how clearly it shows. */
export interface JeepView {
  x: number;
  y: number;
  dx: number;
  dy: number;
  /** Seats still taken, counted from the driver. */
  seated: boolean[];
  alpha: number;
}

/**
 * Plans the drive for a country (`seed` picks among the ways in), or null when
 * no car can reach the town hall. It passes along the south side of the hall
 * when the land there allows, and otherwise comes to the door and turns back.
 */
export function planJeep(ground: Ground, seed: number): JeepPlan | null {
  const cost = new Uint8Array(ZONE_CELLS);
  for (let i = 0; i < ZONE_CELLS; i++) cost[i] = ground.drive[i] ? 1 : 0;
  const lane = [-3, -2, -1, 0, 1, 2, 3].every((dc) => cost[cellIndex(dc, 2)] && cost[cellIndex(dc, 3)]);
  const eastward = (seed & 1) === 0;
  let points: Point[] | null;
  let stop: Point;
  if (lane) {
    stop = [0.5, STOP_Y];
    const west: Point = [-2.5, STOP_Y];
    const east: Point = [3.5, STOP_Y];
    const [from, to] = eastward ? [west, east] : [east, west];
    // Comes in from the side it starts on, leaves on the far side, a little ahead of where it was going.
    const inAngle = eastward ? 150 : 30;
    const outAngle = eastward ? 15 : 165;
    const come = edgeWay(cost, cellOfPoint(from[0], from[1]), inAngle, seed);
    const go = edgeWay(cost, cellOfPoint(to[0], to[1]), outAngle, seed >>> 3);
    if (!come || !go) return null;
    points = [...outside(come[0]), ...straight(cost, come), from, stop, to, ...straight(cost, go).reverse(), ...outside(go[0]).reverse()];
  } else {
    // No room to pass: in to the door and back out the same way.
    const door = cellIndex(0, 2);
    const come = edgeWay(cost, door, 90, seed);
    if (!come) return null;
    stop = middle(door);
    const there = [...outside(come[0]), ...straight(cost, come)];
    points = [...there, ...there.slice(0, -1).reverse()];
  }
  const path = rounded(dedupe(points), 2);
  const length = lengthOf(path);
  const stopAt = nearestAlong(path, stop);
  const tStop = clamp((stopAt / SPEED) * 1.6, 2.4, 6.5);
  const exits = [1, 2, 3, 4].map((seat, k) => ({ t: tStop + 0.45 + 0.5 * k, seat, spot: SPOTS[k] }));
  const tLeave = tStop + 2.9;
  const tEnd = tLeave + clamp(((length - stopAt) / SPEED) * 1.6, 2.4, 6.5);
  return { path, length, stopAt, tStop, tLeave, tEnd, exits };
}

/** The jeep `t` seconds after the founding, or null before it comes and after it has gone. */
export function jeepAt(plan: JeepPlan, t: number): JeepView | null {
  if (t < 0 || t >= plan.tEnd) return null;
  let s: number;
  if (t < plan.tStop) {
    // Slowing down to a stop.
    const u = t / plan.tStop;
    s = plan.stopAt * (1 - (1 - u) * (1 - u));
  } else if (t < plan.tLeave) {
    s = plan.stopAt;
  } else {
    // Speeding up again.
    const u = (t - plan.tLeave) / (plan.tEnd - plan.tLeave);
    s = plan.stopAt + (plan.length - plan.stopAt) * u * u;
  }
  const p = along(plan.path, s);
  const seated = SEATS.map((_, seat) => !plan.exits.some((e) => e.seat === seat && t >= e.t));
  return { x: p.x, y: p.y, dx: p.dx, dy: p.dy, seated, alpha: Math.max(0, Math.min(1, t / 0.6, (plan.tEnd - t) / 0.8)) };
}

/** Where a seat is when the jeep stands at (x, y) facing (dx, dy). */
export function seatAt(jeep: { x: number; y: number; dx: number; dy: number }, seat: number): Point {
  const [u, v] = SEATS[seat];
  return [jeep.x + jeep.dx * u - jeep.dy * v, jeep.y + jeep.dy * u + jeep.dx * v];
}

/**
 * The way from the edge of the country to a cell, as cells from the edge, for
 * the edge cell that lies closest to `angle` (degrees, 0 east, 90 south).
 */
function edgeWay(cost: Uint8Array, to: number, angle: number, seed: number): number[] | null {
  if (to < 0 || !cost[to]) return null;
  const { dist, prev } = spread(cost, to);
  const rim = (TERRITORY_RADIUS - 1.5) ** 2;
  let best = -1;
  let bestScore = Infinity;
  for (let i = 0; i < ZONE_CELLS; i++) {
    if (dist[i] === Infinity) continue;
    const [dc, dr] = cellAt(i);
    const d2 = dc * dc + dr * dr;
    if (d2 < rim || d2 > TERRITORY_R2) continue;
    const a = (Math.atan2(dr, dc) * 180) / Math.PI;
    let off = Math.abs(a - angle) % 360;
    if (off > 180) off = 360 - off;
    // A little leeway from the seed, so countries do not all look alike.
    const score = off + ((seed >>> (i % 13)) % 25);
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return best < 0 ? null : wayBack(prev, dist, best);
}

/** The cells of a way as a line that heads straight wherever the land lets it. */
function straight(cost: Uint8Array, cells: number[]): Point[] {
  const open = (c: number): boolean => c > 0;
  const out: Point[] = [middle(cells[0])];
  let i = 0;
  while (i < cells.length - 1) {
    let j = i + 1;
    for (let k = Math.min(cells.length - 1, i + 20); k > i + 1; k--) {
      if (clear(cost, middle(cells[i]), middle(cells[k]), cells[i], cells[k], open)) {
        j = k;
        break;
      }
    }
    out.push(middle(cells[j]));
    i = j;
  }
  return out;
}

/** A point a little beyond an edge cell, away from the town hall, to come in from. */
function outside(edge: number): Point[] {
  const [x, y] = middle(edge);
  const d = Math.hypot(x - 0.5, y - 0.5) || 1;
  return [[x + ((x - 0.5) / d) * 2.5, y + ((y - 0.5) / d) * 2.5]];
}

function dedupe(points: Point[]): Point[] {
  return points.filter((p, i) => i === 0 || Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) > 1e-3);
}

/** How far along a line the point of it nearest to `p` lies. */
function nearestAlong(path: Point[], p: Point): number {
  let best = 0;
  let bestD = Infinity;
  let s = 0;
  for (let i = 1; i < path.length; i++) {
    const [x0, y0] = path[i - 1];
    const [x1, y1] = path[i];
    const len = Math.hypot(x1 - x0, y1 - y0);
    const t = len ? Math.max(0, Math.min(1, ((p[0] - x0) * (x1 - x0) + (p[1] - y0) * (y1 - y0)) / (len * len))) : 0;
    const d = Math.hypot(x0 + (x1 - x0) * t - p[0], y0 + (y1 - y0) * t - p[1]);
    if (d < bestD) {
      bestD = d;
      best = s + t * len;
    }
    s += len;
  }
  return best;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
